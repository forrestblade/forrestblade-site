// Single source of truth for the event spec. Rendered on
// /how-this-site-is-measured and mirrored in MEASUREMENT.md and the README.

export interface SpecRow {
  event: string;
  trigger: string;
  params: string;
  ga4: string;
}

export const EVENT_SPEC: SpecRow[] = [
  {
    event: "consent_update",
    trigger: "Banner accept or decline",
    params: "consent_state",
    ga4: "consent_update (custom)",
  },
  {
    event: "cta_click",
    trigger: "Any primary or secondary CTA",
    params: "cta_id, cta_location",
    ga4: "cta_click (custom)",
  },
  {
    event: "scroll_depth",
    trigger: "50 and 90 percent of page height",
    params: "percent, page_path",
    ga4: "scroll (custom, params percent + page_path)",
  },
  {
    event: "form_start",
    trigger: "First interaction with audit form",
    params: "form_id",
    ga4: "form_start (custom)",
  },
  {
    event: "form_submit",
    trigger: "/thanks page load after submit",
    params: "form_id",
    ga4: "generate_lead (marked as a key event)",
  },
  {
    event: "outbound_click",
    trigger: "Click on external link",
    params: "link_url",
    ga4: "click (outbound, param link_url)",
  },
];

export const TOOLS_IN_GTM = [
  "GA4 configuration tag",
  "GA4 event tags (one per custom event above)",
  "Microsoft Clarity tag (fires only after analytics consent)",
];

export const NOT_COLLECTED = [
  "No data of any kind before you accept. Consent Mode v2 defaults to denied.",
  "No cross-site advertising cookies. This site runs no ad pixels.",
  "No form field contents in analytics. Your audit details go only to HubSpot and my email.",
  "No session recordings or heatmaps until you accept. Clarity is gated on consent.",
  "No fingerprinting, no data brokers, no selling anything to anyone.",
];
