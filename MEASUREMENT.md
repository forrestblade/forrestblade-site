# Tracking plan: forrestblade.com

This is the tracking plan for this site. It is also the template I hand to every
client. If you are reading it as a client, replace the site name, the tool IDs,
and the event list with yours. The structure stays the same.

The point of this document is simple: anyone on your team should be able to read
it and understand exactly what the site measures, how consent works, and what is
never collected. No tribal knowledge, no guessing.

Every client gets a document like this.

---

## 1. What we measure and why

This site has one job: turn visitors into audit requests, and let us see which
pages and sources actually do that. So the plan is built around one key event
(a submitted audit request) and the steps that lead to it.

Measurement is defined before design. The events below existed as a spec before
a single page was built. The pages were then built to fire them honestly.

---

## 2. Consent approach

- **Basic consent mode.** Consent Mode v2 defaults to `denied` for all storage
  types, and Google Tag Manager is not loaded at all until the visitor accepts.
  Nothing is sent before a choice, not even cookieless pings. Decline and
  Google's scripts never load.
- A small, dismissible banner offers `Accept` and `Decline`. Both are real. No
  pre-ticked boxes, no wall, no dark patterns.
- On `Accept`, consent updates `analytics_storage` to `granted` (and only
  `analytics_storage`: the advertising signals `ad_storage`, `ad_user_data`,
  and `ad_personalization` stay denied permanently, because this site runs no
  ad pixels), GTM loads, and a `consent_update` event fires. On `Decline`,
  everything stays off and the site works identically.
- The choice is stored in a first-party cookie (`fb_consent`) for 12 months.
- Every measurement tag in GTM additionally requires `analytics_storage`, as
  defense in depth on top of the deferred load.

The marketing page prints this in a live console panel, where events read
`queued: consent pending` before consent and `pushed` after.

---

## 3. Tools

| Tool                  | Role                                                        | Loads |
| --------------------- | ----------------------------------------------------------- | ----- |
| Google Tag Manager    | The single tag pipe. Everything runs through it.            | After consent (basic consent mode) |
| Google Analytics 4    | Traffic and events. Configured inside GTM.                  | After consent |
| Microsoft Clarity     | Heatmaps and session replay.                                | After consent |
| HubSpot               | CRM. Receives what the audit form submits, including a note of the lead's first-touch source. | On form submit only |

There are no analytics snippets hardcoded in the site. GTM is the only pipe.

---

## 4. Event spec

| Event            | Trigger                              | Params                   | GA4 event       |
| ---------------- | ------------------------------------ | ------------------------ | --------------- |
| `consent_update` | Banner accept or decline             | `consent_state`          | `consent_update`|
| `cta_click`      | Any primary or secondary CTA         | `cta_id`, `cta_location` | `cta_click`     |
| `section_view`   | Labelled section scrolls into view   | `section_id`             | `section_view`  |
| `scroll_depth`   | 50 and 90 percent of page height     | `percent`, `page_path`   | `scroll`        |
| `form_start`     | First interaction with audit form    | `form_id`                | `form_start`    |
| `form_submit`    | /thanks page load after submit       | `form_id`                | `generate_lead` |
| `outbound_click` | Click on an external link            | `link_url`               | `click`         |

`form_submit` maps to `generate_lead` and is marked as the GA4 key event. It
fires on the `/thanks` confirmation page, not on the form page, because a submit
is not a success until the server confirms it.

### Parameter reference

| Param          | Type   | Example                         | Notes                              |
| -------------- | ------ | ------------------------------- | ---------------------------------- |
| `consent_state`| string | `granted` / `denied`            | The visitor's choice               |
| `cta_id`       | string | `hero_audit`                    | Stable id per CTA                  |
| `cta_location` | string | `hero`                          | Where the CTA lives                |
| `section_id`   | string | `the_offer`                     | Which labelled section was seen (fires once each per page load) |
| `percent`      | number | `50` / `90`                     | Scroll threshold reached           |
| `page_path`    | string | `/services`                     | Path at time of scroll             |
| `form_id`      | string | `audit`                         | Which form                         |
| `link_url`     | string | `https://example.com`           | Destination of an outbound click   |

---

## 5. Funnel

1. Visit (`page_view`)
2. Engaged (`scroll_depth` 50, then 90)
3. Considered the offer (`cta_click`)
4. Started the form (`form_start`)
5. Submitted the request (`generate_lead`, key event)

Reporting focuses on step 5 by source and by which CTAs and pages produced the
form starts that led to it.

---

## 6. What is NOT collected

- No data of any kind before you accept. Google's scripts are not even loaded
  until then; decline and they never load at all.
- No cross-site advertising cookies. This site runs no ad pixels, and Accept
  only ever grants analytics, never advertising signals.
- No cookies past 13 months. GA4's `_ga*` cookies are capped at 390 days and
  carry `Secure` + `SameSite=Lax` (set via `cookie_expires`/`cookie_flags` on
  the GTM Google tag, enforced again client-side). The consent cookie
  (`fb_consent`) lasts 12 months.
- No form field contents in analytics. Audit details, plus the page and source
  that brought the visitor (landing page, referrer, UTM), go only to HubSpot
  and to the notification email.
- No session recordings or heatmaps until consent. Clarity is gated on consent.
- No fingerprinting, no data brokers, nothing sold to anyone.

---

## 7. Ownership

The client owns everything: the domain, the repository, the GTM container, the
GA4 property, the CRM, and every account. It is all configured under the
client's ownership from day one. There is no lock-in and no proprietary layer.

---

## 8. How to validate

1. Load the site with the Network tab open. Confirm NO request to
   `googletagmanager.com` (or any Google host) before consent: GTM is not
   injected until Accept.
2. Accept the banner. Confirm GTM loads, `consent_update` fires, and GA4
   begins. Confirm `analytics_storage` is granted while all `ad_*` signals
   remain denied.
3. Walk the funnel: click a CTA, scroll a labelled section into view
   (`section_view`), scroll to 50 and 90 percent, start and submit the form.
   Confirm each event and its params in GTM Preview and in GA4 DebugView.
4. Confirm `generate_lead` fires once on `/thanks` after a real submission,
   does NOT fire on a direct visit to `/thanks`, and is marked as a key event.
5. Reload after declining. Confirm Google's scripts never load and the site
   works identically.
