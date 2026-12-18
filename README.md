# forrestblade.com

The personal site for Forrest Blade. Marketing sites that measure
themselves: design to deployment to attribution.

This site is the pitch. It is fast, measured, and documented, and it publishes
its own tracking plan at `/how-this-site-is-measured`. Every technical decision
here is part of the offer, not overhead.

- Framework: Astro 5 (static output), Tailwind CSS 4
- Hosting: Cloudflare Pages + one Pages Function for the form
- Martech: GTM as the single tag pipe, loaded only after consent (basic
  consent mode), GA4 + Consent Mode v2, Microsoft Clarity
- Forms: HTML form to `/api/audit`, Turnstile spam check, HubSpot upsert, Resend
  notification
- Fonts: Switzer (variable) and IBM Plex Mono, self-hosted woff2, no CDN

---

## 1. Local setup

Requirements: Node 22 (22.12 or later, what CI uses), 24, or 26 and later,
and npm. Vitest does not support Node 23 or 25.

```bash
npm install
cp .env.example .env            # public build vars
cp .dev.vars.example .dev.vars  # server secrets for the form function
npm run dev                     # http://localhost:4321
```

`npm run dev` runs the static site. The form endpoint (`/api/audit`) is a
Cloudflare Pages Function and does not run under `astro dev`. To exercise the
form locally, build and run it with Wrangler:

```bash
npm run build
npx wrangler pages dev dist
```

Wrangler reads secrets from `.dev.vars` (gitignored). The build step also
regenerates the Open Graph images (`npm run og`).

### Scripts

| Script          | What it does                                              |
| --------------- | -------------------------------------------------------- |
| `npm run dev`   | Astro dev server                                         |
| `npm run build` | Generates OG images, then builds the static site to dist |
| `npm run og`    | Regenerates OG images only                               |
| `npm run preview` | Preview the built static output                        |
| `npm test`      | Vitest tests for the form function (fetch is mocked) and the check scripts |
| `npm run check` | `astro check` (types and templates)                      |
| `npm run check:links` | Checks internal links and anchors in dist (build first) |
| `npm run check:meta` | Fails on any meta description in dist over 160 characters (build first) |
| `npm run check:links:external` | Fetches every outside link in dist (HEAD, then GET), about one request a second per host; reports dead, redirected and not-checked links (build first; `--strict` also fails on redirects) |
| `npm run check:a11y` | Runs axe-core on every page in dist in headless Chrome (build first; `CHROME_PATH` if Chrome is elsewhere) |

CI (`.github/workflows/ci.yml`) runs `npm test`, `npm run check`,
`npm run build`, `npm run check:links`, `npm run check:meta` and
`npm run check:a11y` on Node 22
for pushes to main and for pull requests. Vitest needs Node 22.12 or
later, 24, or 26 and later (`^22.12.0 || ^24.0.0 || >=26.0.0`), and
puppeteer-core needs 22.12 or later. The a11y check fails on any axe
violation except the open design decisions listed in `KNOWN` in
`scripts/check-a11y.mjs`, and it also fails when a `KNOWN` entry matches
nothing, so a decided entry gets removed. On `/marketing` it fires 12
events first, so the dimmed rows of the event console are checked too.

The outside link check is not in CI, because other people's servers flake.
It has its own workflow (`.github/workflows/links.yml`, run by hand from the
Actions tab) and runs locally with `npm run check:links:external`. Links that
answer 401, 403, 429 or 503, and Google search URLs, are reported as "not
checked" and do not fail it.

---

## 2. Environment variables

### Public (build time, safe in the browser) - set in `.env` and in Cloudflare Pages build variables

| Name                        | Example           | Purpose                                        |
| --------------------------- | ----------------- | ---------------------------------------------- |
| `PUBLIC_GTM_ID`             | `GTM-N67SX2N9`    | GTM container. The single tag pipe.            |
| `PUBLIC_TURNSTILE_SITE_KEY` | `0x4AAAAAAA...`   | Turnstile public site key, rendered on /audit. |

There are deliberately no fallback IDs in the source. Leave a variable unset
and that feature is off, so a fork or preview build can never send data to the
production GTM container.

### Secret (server only) - set in `.dev.vars` locally and as encrypted variables in Cloudflare Pages

| Name                    | Purpose                                                          |
| ----------------------- | --------------------------------------------------------------- |
| `TURNSTILE_SECRET_KEY`  | Verifies the Turnstile token server-side.                       |
| `HUBSPOT_TOKEN`         | HubSpot private app token. Upserts the contact and adds a note. |
| `RESEND_API_KEY`        | Sends the lead notification email to mail@forrestblade.com.     |

Never commit real secrets. `.dev.vars` is gitignored; only `.dev.vars.example`
(placeholders) is tracked. Rotate any key that has been shared in plaintext.

The current IDs for this project:

- GTM container: `GTM-N67SX2N9`
- GA4 measurement ID: `G-YQRCT6LB0E` (entered in GTM, not in the source)
- Microsoft Clarity project: `xjxaoy5hrc` (entered in GTM, not in the source)

---

## 3. GTM container setup

There are no hardcoded GA4 or Clarity snippets in this codebase. GTM is the only
pipe. Recreate the following in the container `GTM-N67SX2N9`. Names below match
the dataLayer event spec exactly so the mapping is obvious.

### 3.1 Variables (Data Layer Variables)

Create one Data Layer Variable per parameter, named `DLV - <param>`:

| Variable name        | Data Layer Variable Name |
| -------------------- | ------------------------ |
| `DLV - consent_state`| `consent_state`          |
| `DLV - cta_id`       | `cta_id`                 |
| `DLV - cta_location` | `cta_location`           |
| `DLV - section_id`   | `section_id`             |
| `DLV - percent`      | `percent`                |
| `DLV - page_path`    | `page_path`              |
| `DLV - form_id`      | `form_id`                |
| `DLV - link_url`     | `link_url`               |

### 3.2 Triggers (Custom Event, event name == dataLayer event)

| Trigger name             | Type         | Fires on event name |
| ------------------------ | ------------ | ------------------- |
| `CE - consent_update`    | Custom Event | `consent_update`    |
| `CE - cta_click`         | Custom Event | `cta_click`         |
| `CE - section_view`      | Custom Event | `section_view`      |
| `CE - scroll_depth`      | Custom Event | `scroll_depth`      |
| `CE - form_start`        | Custom Event | `form_start`        |
| `CE - form_submit`       | Custom Event | `form_submit`       |
| `CE - outbound_click`    | Custom Event | `outbound_click`    |

For the GA4 configuration and Clarity tags, use the built-in
`Consent Initialization - All Pages` trigger (or `All Pages`).

### 3.3 Consent gating (do this on every measurement tag)

The site runs basic consent mode: Consent Mode v2 defaults to `denied` and GTM
itself is only injected after the visitor accepts (`window.__fbLoadGtm`, see
`BaseLayout.astro` and `consent.ts`). Accept grants `analytics_storage` ONLY;
all `ad_*` signals stay denied permanently because the site runs no ad pixels.

As defense in depth, still gate every tag: open Tag > Advanced Settings >
Consent Settings and set `Require additional consent for this tag to fire` =
`analytics_storage`. Even if the container is ever loaded early by mistake,
no tag can fire before consent.

### 3.4 Tags

1. `GA4 - Configuration`
   - Type: Google Tag, Tag ID `G-YQRCT6LB0E`
   - Trigger: `Consent Initialization - All Pages`
   - Consent: require `analytics_storage`
   - Configuration settings (REQUIRED — fixes GA4's 400-day, no-Secure
     cookie defaults, which fail the 13-month analytics-cookie ceiling):
     - `cookie_expires` = `33696000` (390 days, in seconds)
     - `cookie_flags` = `SameSite=Lax;Secure`

   `BaseLayout.astro` also re-issues `_ga*` cookies with the same cap and
   flags as a safety net, but the container should be correct at the source.

2. `GA4 - cta_click`
   - Type: GA4 Event, Configuration tag: `GA4 - Configuration`
   - Event name: `cta_click`
   - Parameters: `cta_id` = `{{DLV - cta_id}}`, `cta_location` = `{{DLV - cta_location}}`
   - Trigger: `CE - cta_click`

2b. `GA4 - section_view`
   - Event name: `section_view`
   - Parameters: `section_id` = `{{DLV - section_id}}`
   - Trigger: `CE - section_view`

3. `GA4 - scroll_depth`
   - Event name: `scroll`
   - Parameters: `percent` = `{{DLV - percent}}`, `page_path` = `{{DLV - page_path}}`
   - Trigger: `CE - scroll_depth`

4. `GA4 - form_start`
   - Event name: `form_start`
   - Parameters: `form_id` = `{{DLV - form_id}}`
   - Trigger: `CE - form_start`

5. `GA4 - generate_lead`  (this is the key event)
   - Event name: `generate_lead`
   - Parameters: `form_id` = `{{DLV - form_id}}`
   - Trigger: `CE - form_submit`
   - In GA4: Admin > Events > mark `generate_lead` as a key event.

6. `GA4 - outbound_click`
   - Event name: `click`
   - Parameters: `link_url` = `{{DLV - link_url}}`
   - Trigger: `CE - outbound_click`

7. `GA4 - consent_update` (optional, useful while validating)
   - Event name: `consent_update`
   - Parameters: `consent_state` = `{{DLV - consent_state}}`
   - Trigger: `CE - consent_update`

8. `Microsoft Clarity`
   - Use the community template "Microsoft Clarity" (Tag Templates > Search).
   - Project ID: `xjxaoy5hrc`
   - Trigger: `Consent Initialization - All Pages`
   - Consent: require `analytics_storage` (Clarity only fires after consent)

Publish the container. Use GTM Preview to confirm each event fires and each tag
respects consent.

---

## 4. GA4 mapping table

| dataLayer event  | GTM trigger            | GA4 event name  | Params                  | Notes                    |
| ---------------- | ---------------------- | --------------- | ----------------------- | ------------------------ |
| `consent_update` | `CE - consent_update`  | `consent_update`| `consent_state`         | Optional, for validation |
| `cta_click`      | `CE - cta_click`       | `cta_click`     | `cta_id`, `cta_location`|                          |
| `section_view`   | `CE - section_view`    | `section_view`  | `section_id`            | Once per section per page |
| `scroll_depth`   | `CE - scroll_depth`    | `scroll`        | `percent`, `page_path`  | Our own 50/90 thresholds |
| `form_start`     | `CE - form_start`      | `form_start`    | `form_id`               |                          |
| `form_submit`    | `CE - form_submit`     | `generate_lead` | `form_id`               | KEY EVENT                |
| `outbound_click` | `CE - outbound_click`  | `click`         | `link_url`              | Outbound                 |

---

## 5. Form endpoint (`/api/audit`)

`functions/api/audit.ts` is a Cloudflare Pages Function. On POST it:

1. Validates and length-caps name, email, company, website server-side.
2. Verifies the Turnstile token (`TURNSTILE_SECRET_KEY`).
3. Upserts a HubSpot contact (`HUBSPOT_TOKEN`) via the native
   upsert-by-email endpoint and attaches the message plus the lead's
   first-touch source (landing page, referrer, UTM, gclid, captured
   first-party by `analytics.ts` and carried in hidden form fields) as a note.
4. Sends a notification email to mail@forrestblade.com via Resend
   (`RESEND_API_KEY`), with the same source block.
5. Redirects `303` to `/thanks`, which fires `form_submit` -> `generate_lead`
   only when the form set a pending flag (a direct `/thanks` visit fires
   nothing).

All upstream calls have a 10s timeout. If HubSpot OR Resend fails, the error
is logged and the user still succeeds, because the lead reached the other
channel. If BOTH fail, the payload is written to the `LEADS` KV namespace as a
dead letter (see `wrangler.toml`); if that is not possible either, the visitor
is sent back to `/audit?error=send` with the direct email address, never a
false success.

### Third-party setup

- Turnstile: create a widget for `forrestblade.com`. Put the site key in
  `PUBLIC_TURNSTILE_SITE_KEY` and the secret in `TURNSTILE_SECRET_KEY`.
- HubSpot: create a private app with scopes `crm.objects.contacts.read` and
  `crm.objects.contacts.write` (add notes scope if your portal lists it). Put
  the token in `HUBSPOT_TOKEN`.
- Resend: verify the `forrestblade.com` sending domain, then the notification
  sends from `notifications@forrestblade.com`. Put the key in `RESEND_API_KEY`.

---

## 6. Deploy to Cloudflare Pages

1. Push this repo to GitHub.
2. Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git.
3. Build settings:
   - Framework preset: Astro
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variable `NODE_VERSION` = `22`
4. Add environment variables (Production and Preview):
   - Plaintext: `PUBLIC_GTM_ID`, `PUBLIC_TURNSTILE_SITE_KEY`
   - Encrypted (Secret): `TURNSTILE_SECRET_KEY`, `HUBSPOT_TOKEN`, `RESEND_API_KEY`
5. Deploy. The `functions/` directory is picked up automatically, so
   `/api/audit` is live with no extra config.

---

## 7. DNS notes for forrestblade.com (registrar: Spaceship)

You keep Spaceship as the registrar and point DNS at Cloudflare Pages.

Recommended (simplest, best performance):

1. Add `forrestblade.com` as a site in Cloudflare (free plan).
2. In Spaceship, set the domain nameservers to the two Cloudflare gives you.
3. In Pages > your project > Custom domains, add `forrestblade.com` and
   `www.forrestblade.com`. Cloudflare creates the records and SSL automatically.

Alternative (keep DNS at Spaceship):

- `CNAME www` -> `your-project.pages.dev`
- Apex `forrestblade.com` -> use Spaceship ALIAS/ANAME to `your-project.pages.dev`
  if offered. If not, use the recommended path above; Cloudflare handles apex
  flattening cleanly.

If you verify the Resend sending domain, add the Resend DKIM/SPF records to
whichever DNS is authoritative (Cloudflare if you moved nameservers).

---

## 8. Budgets and guardrails

- First-party JS is a few KB total (console motif, consent, analytics helper,
  nav, form). GTM is the only third-party script site-wide and loads only
  after consent; Turnstile loads on `/audit` only.
- Basic consent mode: Consent Mode v2 defaults to `denied` and GTM is not
  injected until the visitor accepts. This ordering is non-negotiable; if the
  console motif ever conflicts with consent, consent wins.
- Security and caching headers ship from `public/_headers` (CSP, HSTS,
  nosniff, frame-ancestors, immutable caching for `/_astro/` and `/fonts/`).
  The CSP already allowlists GTM, GA4, Clarity (including its `c.bing.com`
  collector endpoint in `connect-src`/`img-src`), Turnstile, and Tag
  Assistant; extend it before adding any new third-party tool.
- Fonts are self-hosted woff2 with `font-display: swap`, two faces preloaded.
- Targets: Lighthouse 100 on Home in production, LCP < 1.5s on 4G, CLS < 0.05.

---

## 9. Project structure

```
functions/api/audit.ts        Cloudflare Pages Function (form endpoint)
public/_headers               security + caching headers (Cloudflare Pages)
public/fonts/                 self-hosted woff2
public/og/                    generated Open Graph PNGs (build output)
public/robots.txt, favicon.svg
scripts/generate-og.mjs       build-time OG generation (satori + resvg)
scripts/*.ttf                 fonts used only for OG rendering
src/components/               UI components (console motif, CTA, nav, etc.)
src/layouts/BaseLayout.astro  head, consent+GTM bootstrap, JSON-LD, footer
src/lib/                      site config, typed analytics, consent, console
src/pages/                    routes
MEASUREMENT.md                the client-ready tracking plan template
```
