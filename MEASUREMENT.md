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

- Consent Mode v2 defaults to `denied` for all storage types. This is set in the
  page head BEFORE Google Tag Manager loads. Nothing is sent before a choice.
- A small, dismissible banner offers `Accept` and `Decline`. Both are real. No
  pre-ticked boxes, no wall, no dark patterns.
- On `Accept`, consent updates to `granted`, a `consent_update` event fires, and
  measurement tags begin to fire. On `Decline`, everything stays off and the
  site works identically.
- The choice is stored in a first-party cookie (`fb_consent`) for 12 months.
- Every measurement tag in GTM additionally requires `analytics_storage`, so
  tags cannot fire until consent is granted, even by accident.

The home page prints this honestly in a live console panel: events read
`queued: consent pending` before consent and `pushed` after.

---

## 3. Tools

| Tool                  | Role                                                        | Loads |
| --------------------- | ----------------------------------------------------------- | ----- |
| Google Tag Manager    | The single tag pipe. Everything runs through it.            | Always (no cookies until consent) |
| Google Analytics 4    | Traffic and events. Configured inside GTM.                  | After consent |
| Microsoft Clarity     | Heatmaps and session replay.                                | After consent |
| HubSpot               | CRM. Receives only what the audit form submits.             | On form submit only |

There are no analytics snippets hardcoded in the site. GTM is the only pipe.

---

## 4. Event spec

| Event            | Trigger                              | Params                   | GA4 event       |
| ---------------- | ------------------------------------ | ------------------------ | --------------- |
| `consent_update` | Banner accept or decline             | `consent_state`          | `consent_update`|
| `cta_click`      | Any primary or secondary CTA         | `cta_id`, `cta_location` | `cta_click`     |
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

- No data of any kind before you accept. Consent defaults to denied.
- No cross-site advertising cookies. This site runs no ad pixels.
- No form field contents in analytics. Audit details go only to HubSpot and to
  the notification email.
- No session recordings or heatmaps until consent. Clarity is gated on consent.
- No fingerprinting, no data brokers, nothing sold to anyone.

---

## 7. Ownership

The client owns everything: the domain, the repository, the GTM container, the
GA4 property, the CRM, and every account. It is all configured under the
client's ownership from day one. There is no lock-in and no proprietary layer.

---

## 8. How to validate

1. Load the site in GTM Preview. Confirm no tags fire before consent.
2. Accept the banner. Confirm `consent_update` fires and GA4 begins.
3. Walk the funnel: click a CTA, scroll to 50 and 90 percent, start and submit
   the form. Confirm each event and its params in Preview and in GA4 DebugView.
4. Confirm `generate_lead` fires once on `/thanks` and is marked as a key event.
