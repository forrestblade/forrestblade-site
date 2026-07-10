/**
 * POST /api/audit  (Cloudflare Pages Function)
 *
 * Flow:
 *   1. Validate and length-cap fields server-side.
 *   2. Verify the Cloudflare Turnstile token.
 *   3. Upsert a HubSpot contact (native upsert-by-email) and attach the
 *      message + first-touch source as a note.
 *   4. Send a notification email via Resend.
 *   5. Redirect 303 to /thanks.
 *
 * Reliability rule: a lead is never silently lost.
 *   - A single downstream failure (HubSpot OR Resend) is logged and the
 *     visitor still succeeds, because the lead reached at least one place.
 *   - If BOTH fail, the payload is written to the LEADS KV namespace as a
 *     dead letter. If that is not possible either, the visitor is sent back
 *     to the form with an honest error and the direct email address, instead
 *     of a false "Request received".
 */

interface KVNamespaceLite {
  put(
    key: string,
    value: string,
    options?: { expirationTtl?: number },
  ): Promise<void>;
}

interface Env {
  TURNSTILE_SECRET_KEY: string;
  HUBSPOT_TOKEN: string;
  RESEND_API_KEY: string;
  // Optional dead-letter store. Bind a KV namespace named LEADS (see
  // wrangler.toml). The function degrades gracefully without it.
  LEADS?: KVNamespaceLite;
}

interface Context {
  request: Request;
  env: Env;
}

const NOTIFY_TO = "mail@forrestblade.com";
const NOTIFY_FROM = "Forrest Blade <notifications@forrestblade.com>";
const FETCH_TIMEOUT_MS = 10_000;

/** First-touch attribution fields the form may carry. All optional. */
const ATTRIB_FIELDS = [
  "landing_page",
  "referrer",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
] as const;

interface LeadPayload {
  email: string;
  name: string;
  company: string;
  website: string;
  message: string;
  attribution: Record<string, string>;
}

/** fetch with a hard timeout so a hung upstream cannot stall the function. */
function fetchT(url: string, init: RequestInit = {}): Promise<Response> {
  return fetch(url, { ...init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
}

/** Trim and cap a form value. The caps are generous; they exist to stop abuse. */
function cap(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

function redirect(request: Request, path: string): Response {
  const url = new URL(path, request.url);
  return new Response(null, { status: 303, headers: { Location: url.href } });
}

function isEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

function normalizeUrl(v: string): string | null {
  const raw = v.trim();
  if (!raw) return null;
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withProto).href;
  } catch {
    return null;
  }
}

/** Human-readable source block for the note and the email. */
function attributionLines(attribution: Record<string, string>): string[] {
  const labels: Record<string, string> = {
    landing_page: "Landing page",
    referrer: "Referrer",
    utm_source: "utm_source",
    utm_medium: "utm_medium",
    utm_campaign: "utm_campaign",
    utm_term: "utm_term",
    utm_content: "utm_content",
    gclid: "gclid",
  };
  const lines: string[] = [];
  for (const key of ATTRIB_FIELDS) {
    const value = attribution[key];
    if (value) lines.push(`${labels[key]}: ${value}`);
  }
  return lines.length ? ["Source:", ...lines] : ["Source: (direct or unknown)"];
}

async function verifyTurnstile(
  token: string,
  secret: string,
  ip: string | null,
): Promise<boolean> {
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set("remoteip", ip);
    const res = await fetchT(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      { method: "POST", body },
    );
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (err) {
    console.error("turnstile verify failed", err);
    return false;
  }
}

/**
 * Create-or-update the HubSpot contact via the native upsert-by-email
 * endpoint (no brittle parsing of 409 error messages), then attach the
 * message and first-touch source as a note.
 */
async function upsertHubspot(token: string, data: LeadPayload): Promise<void> {
  const [firstname, ...rest] = data.name.split(/\s+/);
  const lastname = rest.join(" ");
  const properties = {
    email: data.email,
    firstname: firstname || data.name,
    lastname,
    company: data.company,
    website: data.website,
  };
  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const upsertRes = await fetchT(
    "https://api.hubapi.com/crm/v3/objects/contacts/batch/upsert",
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        inputs: [{ idProperty: "email", id: data.email, properties }],
      }),
    },
  );
  if (!upsertRes.ok) {
    const text = await upsertRes.text();
    throw new Error(`HubSpot upsert failed ${upsertRes.status}: ${text}`);
  }
  const upserted = (await upsertRes.json()) as {
    results?: Array<{ id?: string }>;
  };
  const contactId = upserted.results?.[0]?.id;
  if (!contactId) {
    throw new Error("HubSpot upsert returned no contact id");
  }

  // Attach the message + source as a note associated to the contact.
  // Association type 202 = note -> contact.
  const noteText = [
    "Audit request",
    "",
    ...attributionLines(data.attribution),
    "",
    "Message:",
    data.message || "(none)",
  ].join("\n");
  const noteBody = {
    properties: {
      hs_note_body: noteText,
      hs_timestamp: Date.now(),
    },
    associations: [
      {
        to: { id: contactId },
        types: [
          { associationCategory: "HUBSPOT_DEFINED", associationTypeId: 202 },
        ],
      },
    ],
  };
  const noteRes = await fetchT("https://api.hubapi.com/crm/v3/objects/notes", {
    method: "POST",
    headers,
    body: JSON.stringify(noteBody),
  });
  if (!noteRes.ok) {
    const text = await noteRes.text();
    throw new Error(`HubSpot note create failed ${noteRes.status}: ${text}`);
  }
}

async function sendNotification(
  apiKey: string,
  data: LeadPayload,
): Promise<void> {
  const text = [
    "New website check request",
    "",
    `Name:     ${data.name}`,
    `Email:    ${data.email}`,
    `Business: ${data.company}`,
    `Website:  ${data.website || "(none yet)"}`,
    "",
    ...attributionLines(data.attribution),
    "",
    "Message:",
    data.message || "(none)",
  ].join("\n");

  const res = await fetchT("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: NOTIFY_FROM,
      to: [NOTIFY_TO],
      reply_to: data.email,
      subject: `Website check: ${data.company}`,
      text,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Resend send failed ${res.status}: ${body}`);
  }
}

/** Dead-letter store: write the lead to KV so it can be recovered by hand. */
async function storeDeadLetter(
  env: Env,
  payload: LeadPayload,
): Promise<boolean> {
  if (!env.LEADS) {
    console.error("dead-letter skipped: no LEADS KV binding configured");
    return false;
  }
  try {
    const key = `lead:${new Date().toISOString()}:${crypto.randomUUID()}`;
    await env.LEADS.put(key, JSON.stringify(payload));
    console.error(`lead stored as dead letter: ${key}`);
    return true;
  } catch (err) {
    console.error("dead-letter store failed", err);
    return false;
  }
}

export async function onRequestPost(context: Context): Promise<Response> {
  const { request, env } = context;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return redirect(request, "/audit?error=input");
  }

  const name = cap(form.get("name"), 200);
  const email = cap(form.get("email"), 320);
  const company = cap(form.get("company"), 200);
  // Website is optional: someone who wants a brand-new site has nothing to give.
  const website = normalizeUrl(cap(form.get("website"), 500)) || "";
  const message = cap(form.get("message"), 5000);
  const token = cap(form.get("cf-turnstile-response"), 5000);

  const attribution: Record<string, string> = {};
  for (const key of ATTRIB_FIELDS) {
    const value = cap(form.get(key), 500);
    if (value) attribution[key] = value;
  }

  // Server-side validation. The client checks are a courtesy; this is the gate.
  if (!name || !isEmail(email) || !company) {
    return redirect(request, "/audit?error=validation");
  }

  const ip = request.headers.get("CF-Connecting-IP");
  const ok = await verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, ip);
  if (!ok) {
    return redirect(request, "/audit?error=captcha");
  }

  const payload: LeadPayload = {
    email,
    name,
    company,
    website,
    message,
    attribution,
  };

  // Deliver to CRM and email. One failure is logged and tolerated; the lead
  // reached the other channel. Both failing triggers the dead-letter path.
  let hubspotOk = true;
  let resendOk = true;

  try {
    await upsertHubspot(env.HUBSPOT_TOKEN, payload);
  } catch (err) {
    hubspotOk = false;
    console.error("hubspot upsert error", err);
  }

  try {
    await sendNotification(env.RESEND_API_KEY, payload);
  } catch (err) {
    resendOk = false;
    console.error("resend notify error", err);
  }

  if (!hubspotOk && !resendOk) {
    const stored = await storeDeadLetter(env, payload);
    if (!stored) {
      // Nothing captured the lead. Telling the visitor is the only honest move.
      return redirect(request, "/audit?error=send");
    }
  }

  return redirect(request, "/thanks");
}

// Reject non-POST methods cleanly.
export async function onRequestGet(context: Context): Promise<Response> {
  return redirect(context.request, "/audit");
}
