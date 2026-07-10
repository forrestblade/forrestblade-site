/**
 * POST /api/audit  (Cloudflare Pages Function)
 *
 * Flow:
 *   1. Validate fields server-side.
 *   2. Verify the Cloudflare Turnstile token.
 *   3. Upsert a HubSpot contact and attach the message as a note.
 *   4. Send a notification email via Resend.
 *   5. Redirect 303 to /thanks.
 *
 * Reliability rule: HubSpot or Resend failures are logged but never surfaced
 * as a 500. A lead is never lost to a downstream outage. Only a failed spam
 * check or invalid input sends the visitor back to the form.
 */

interface Env {
  TURNSTILE_SECRET_KEY: string;
  HUBSPOT_TOKEN: string;
  RESEND_API_KEY: string;
}

interface Context {
  request: Request;
  env: Env;
}

const NOTIFY_TO = "mail@forrestblade.com";
const NOTIFY_FROM = "Forrest Blade <notifications@forrestblade.com>";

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

async function verifyTurnstile(
  token: string,
  secret: string,
  ip: string | null,
): Promise<boolean> {
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set("remoteip", ip);
    const res = await fetch(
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

/** Create or update a HubSpot contact, then attach the message as a note. */
async function upsertHubspot(
  token: string,
  data: {
    email: string;
    name: string;
    company: string;
    website: string;
    message: string;
  },
): Promise<void> {
  const [firstname, ...rest] = data.name.trim().split(/\s+/);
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

  let contactId: string | null = null;

  // Attempt create. On a 409 conflict the contact already exists.
  const createRes = await fetch(
    "https://api.hubapi.com/crm/v3/objects/contacts",
    { method: "POST", headers, body: JSON.stringify({ properties }) },
  );

  if (createRes.ok) {
    const created = (await createRes.json()) as { id: string };
    contactId = created.id;
  } else if (createRes.status === 409) {
    const conflict = (await createRes.json()) as { message?: string };
    const match = conflict.message?.match(/Existing ID:\s*(\d+)/);
    contactId = match ? match[1] : null;
    if (contactId) {
      await fetch(
        `https://api.hubapi.com/crm/v3/objects/contacts/${contactId}`,
        { method: "PATCH", headers, body: JSON.stringify({ properties }) },
      );
    }
  } else {
    const text = await createRes.text();
    throw new Error(`HubSpot contact upsert failed ${createRes.status}: ${text}`);
  }

  if (!contactId || !data.message.trim()) return;

  // Attach the message as a note associated to the contact.
  // Association type 202 = note -> contact.
  const noteBody = {
    properties: {
      hs_note_body: `Audit request message:\n\n${data.message}`,
      hs_timestamp: Date.now(),
    },
    associations: [
      {
        to: { id: contactId },
        types: [
          {
            associationCategory: "HUBSPOT_DEFINED",
            associationTypeId: 202,
          },
        ],
      },
    ],
  };
  const noteRes = await fetch("https://api.hubapi.com/crm/v3/objects/notes", {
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
  data: {
    email: string;
    name: string;
    company: string;
    website: string;
    message: string;
  },
): Promise<void> {
  const text = [
    "New website check request",
    "",
    `Name:     ${data.name}`,
    `Email:    ${data.email}`,
    `Business: ${data.company}`,
    `Website:  ${data.website || "(none yet)"}`,
    "",
    "Message:",
    data.message || "(none)",
  ].join("\n");

  const res = await fetch("https://api.resend.com/emails", {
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

export async function onRequestPost(context: Context): Promise<Response> {
  const { request, env } = context;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return redirect(request, "/audit?error=input");
  }

  const name = String(form.get("name") || "").trim();
  const email = String(form.get("email") || "").trim();
  const company = String(form.get("company") || "").trim();
  // Website is optional: someone who wants a brand-new site has nothing to give.
  const website = normalizeUrl(String(form.get("website") || "")) || "";
  const message = String(form.get("message") || "").trim();
  const token = String(form.get("cf-turnstile-response") || "");

  // Server-side validation. The client checks are a courtesy; this is the gate.
  if (!name || !isEmail(email) || !company) {
    return redirect(request, "/audit?error=validation");
  }

  const ip = request.headers.get("CF-Connecting-IP");
  const ok = await verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, ip);
  if (!ok) {
    return redirect(request, "/audit?error=captcha");
  }

  const payload = { email, name, company, website, message };

  // From here on, never fail the user. Log and continue.
  try {
    await upsertHubspot(env.HUBSPOT_TOKEN, payload);
  } catch (err) {
    console.error("hubspot upsert error", err);
  }

  try {
    await sendNotification(env.RESEND_API_KEY, payload);
  } catch (err) {
    console.error("resend notify error", err);
  }

  return redirect(request, "/thanks");
}

// Reject non-POST methods cleanly.
export async function onRequestGet(context: Context): Promise<Response> {
  return redirect(context.request, "/audit");
}
