import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onRequestGet, onRequestPost } from "./audit";

const ORIGIN = "https://forrestblade.com";
const TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const HUBSPOT_UPSERT =
  "https://api.hubapi.com/crm/v3/objects/contacts/batch/upsert";
const HUBSPOT_NOTE = "https://api.hubapi.com/crm/v3/objects/notes";
const RESEND = "https://api.resend.com/emails";

type Handler = (init: RequestInit) => Response | Promise<Response>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** Upstream behaviour that works end to end; tests override single routes. */
function happyRoutes(): Record<string, Handler> {
  return {
    [TURNSTILE]: () => json({ success: true }),
    [HUBSPOT_UPSERT]: () => json({ results: [{ id: "123" }] }),
    [HUBSPOT_NOTE]: () => json({ id: "n1" }, 201),
    [RESEND]: () => json({ id: "e1" }),
  };
}

let fetchMock: ReturnType<typeof vi.fn>;

function mockFetch(routes: Record<string, Handler>) {
  fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input.toString();
    const handler = routes[url];
    if (!handler) throw new Error(`unexpected fetch to ${url}`);
    return handler(init);
  });
  vi.stubGlobal("fetch", fetchMock);
}

function calledUrls(): string[] {
  return fetchMock.mock.calls.map(([u]) => String(u));
}

function bodyOf(url: string): string {
  const call = fetchMock.mock.calls.find(([u]) => String(u) === url);
  if (!call) throw new Error(`no call to ${url}`);
  return String((call[1] as RequestInit).body);
}

const env = () => ({
  TURNSTILE_SECRET_KEY: "ts-secret",
  HUBSPOT_TOKEN: "hs-token",
  RESEND_API_KEY: "re-key",
});

const goodFields = (): Record<string, string> => ({
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical Engines",
  website: "example.com",
  message: "Please check my site.",
  "cf-turnstile-response": "token-abc",
  utm_source: "google",
  landing_page: "/audit",
});

function post(fields: Record<string, string>): Request {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return new Request(`${ORIGIN}/api/audit`, {
    method: "POST",
    body: form,
    headers: { "CF-Connecting-IP": "203.0.113.7" },
  });
}

function location(res: Response): string {
  return res.headers.get("Location") ?? "";
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("good input", () => {
  it("verifies Turnstile, upserts HubSpot, emails and redirects to /thanks", async () => {
    mockFetch(happyRoutes());
    const res = await onRequestPost({ request: post(goodFields()), env: env() });

    expect(res.status).toBe(303);
    expect(location(res)).toBe(`${ORIGIN}/thanks`);
    expect(calledUrls()).toEqual([TURNSTILE, HUBSPOT_UPSERT, HUBSPOT_NOTE, RESEND]);
  });

  it("sends the secret, token and client IP to Turnstile", async () => {
    mockFetch(happyRoutes());
    await onRequestPost({ request: post(goodFields()), env: env() });

    const params = new URLSearchParams(bodyOf(TURNSTILE));
    expect(params.get("secret")).toBe("ts-secret");
    expect(params.get("response")).toBe("token-abc");
    expect(params.get("remoteip")).toBe("203.0.113.7");
  });

  it("upserts the contact by email with split name and normalized website", async () => {
    mockFetch(happyRoutes());
    await onRequestPost({ request: post(goodFields()), env: env() });

    const upsert = JSON.parse(bodyOf(HUBSPOT_UPSERT));
    expect(upsert.inputs[0]).toEqual({
      idProperty: "email",
      id: "ada@example.com",
      properties: {
        email: "ada@example.com",
        firstname: "Ada",
        lastname: "Lovelace",
        company: "Analytical Engines",
        website: "https://example.com/",
      },
    });

    const note = JSON.parse(bodyOf(HUBSPOT_NOTE));
    expect(note.associations[0].to.id).toBe("123");
    expect(note.properties.hs_note_body).toContain("utm_source: google");
    expect(note.properties.hs_note_body).toContain("Please check my site.");
  });

  it("emails the notification with reply-to set to the visitor", async () => {
    mockFetch(happyRoutes());
    await onRequestPost({ request: post(goodFields()), env: env() });

    const mail = JSON.parse(bodyOf(RESEND));
    expect(mail.reply_to).toBe("ada@example.com");
    expect(mail.subject).toBe("Website check: Analytical Engines");
    expect(mail.text).toContain("Landing page: /audit");
  });

  it("accepts a request with no website and trims and caps long fields", async () => {
    mockFetch(happyRoutes());
    const fields = goodFields();
    delete fields.website;
    fields.name = `  ${"x".repeat(500)}  `;
    const res = await onRequestPost({ request: post(fields), env: env() });

    expect(location(res)).toBe(`${ORIGIN}/thanks`);
    const props = JSON.parse(bodyOf(HUBSPOT_UPSERT)).inputs[0].properties;
    expect(props.website).toBe("");
    expect(props.firstname).toHaveLength(200);
  });
});

describe("bad input", () => {
  it.each([
    ["missing name", { name: "" }],
    ["whitespace-only name", { name: "   " }],
    ["missing company", { company: "" }],
    ["invalid email", { email: "not-an-email" }],
    ["email with a space", { email: "ada @example.com" }],
  ])("rejects %s without calling any upstream", async (_label, override) => {
    mockFetch(happyRoutes());
    const res = await onRequestPost({
      request: post({ ...goodFields(), ...override }),
      env: env(),
    });

    expect(res.status).toBe(303);
    expect(location(res)).toBe(`${ORIGIN}/audit?error=validation`);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a body that is not form data", async () => {
    mockFetch(happyRoutes());
    const request = new Request(`${ORIGIN}/api/audit`, {
      method: "POST",
      body: "{}",
      headers: { "Content-Type": "application/json" },
    });
    const res = await onRequestPost({ request, env: env() });

    expect(location(res)).toBe(`${ORIGIN}/audit?error=input`);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stops at Turnstile when the token is rejected", async () => {
    mockFetch({ ...happyRoutes(), [TURNSTILE]: () => json({ success: false }) });
    const res = await onRequestPost({ request: post(goodFields()), env: env() });

    expect(location(res)).toBe(`${ORIGIN}/audit?error=captcha`);
    expect(calledUrls()).toEqual([TURNSTILE]);
  });

  it("redirects GET back to the form", async () => {
    const res = await onRequestGet({
      request: new Request(`${ORIGIN}/api/audit`),
      env: env(),
    });
    expect(res.status).toBe(303);
    expect(location(res)).toBe(`${ORIGIN}/audit`);
  });
});

describe("upstream failure", () => {
  it("treats a Turnstile network error as a failed captcha", async () => {
    mockFetch({
      ...happyRoutes(),
      [TURNSTILE]: () => {
        throw new TypeError("network down");
      },
    });
    const res = await onRequestPost({ request: post(goodFields()), env: env() });

    expect(location(res)).toBe(`${ORIGIN}/audit?error=captcha`);
  });

  it("still succeeds when only HubSpot fails", async () => {
    mockFetch({ ...happyRoutes(), [HUBSPOT_UPSERT]: () => json({ status: "error" }, 500) });
    const res = await onRequestPost({ request: post(goodFields()), env: env() });

    expect(location(res)).toBe(`${ORIGIN}/thanks`);
    expect(calledUrls()).toEqual([TURNSTILE, HUBSPOT_UPSERT, RESEND]);
  });

  it("counts a HubSpot upsert with no contact id as a failure", async () => {
    const put = vi.fn(async () => {});
    mockFetch({
      ...happyRoutes(),
      [HUBSPOT_UPSERT]: () => json({ results: [] }),
      [RESEND]: () => json({ message: "bad" }, 500),
    });
    const res = await onRequestPost({
      request: post(goodFields()),
      env: { ...env(), LEADS: { put } },
    });

    expect(location(res)).toBe(`${ORIGIN}/thanks`);
    expect(put).toHaveBeenCalledOnce();
  });

  it("still succeeds when only Resend fails", async () => {
    mockFetch({ ...happyRoutes(), [RESEND]: () => json({ message: "bad" }, 422) });
    const res = await onRequestPost({ request: post(goodFields()), env: env() });

    expect(location(res)).toBe(`${ORIGIN}/thanks`);
  });

  it("writes a dead letter to KV when HubSpot and Resend both fail", async () => {
    const put = vi.fn(async (_key: string, _value: string) => {});
    mockFetch({
      ...happyRoutes(),
      [HUBSPOT_NOTE]: () => json({ message: "bad" }, 400),
      [RESEND]: () => {
        throw new TypeError("network down");
      },
    });
    const res = await onRequestPost({
      request: post(goodFields()),
      env: { ...env(), LEADS: { put } },
    });

    expect(location(res)).toBe(`${ORIGIN}/thanks`);
    expect(put).toHaveBeenCalledOnce();
    const [key, value] = put.mock.calls[0];
    expect(key).toMatch(/^lead:/);
    expect(JSON.parse(value)).toMatchObject({
      email: "ada@example.com",
      company: "Analytical Engines",
      attribution: { utm_source: "google", landing_page: "/audit" },
    });
  });

  it("sends the visitor back with an error when both fail and there is no KV", async () => {
    mockFetch({
      ...happyRoutes(),
      [HUBSPOT_UPSERT]: () => json({}, 503),
      [RESEND]: () => json({}, 503),
    });
    const res = await onRequestPost({ request: post(goodFields()), env: env() });

    expect(location(res)).toBe(`${ORIGIN}/audit?error=send`);
  });

  it("sends the visitor back with an error when the KV write also fails", async () => {
    const put = vi.fn(async () => {
      throw new Error("kv down");
    });
    mockFetch({
      ...happyRoutes(),
      [HUBSPOT_UPSERT]: () => json({}, 503),
      [RESEND]: () => json({}, 503),
    });
    const res = await onRequestPost({
      request: post(goodFields()),
      env: { ...env(), LEADS: { put } },
    });

    expect(location(res)).toBe(`${ORIGIN}/audit?error=send`);
  });
});
