// Shared event and window typings for the dataLayer helper and console motif.

export type ConsentState = "granted" | "denied";

export type FbEvent =
  | { event: "consent_update"; consent_state: ConsentState }
  | { event: "cta_click"; cta_id: string; cta_location: string }
  | { event: "section_view"; section_id: string }
  | { event: "scroll_depth"; percent: 50 | 90; page_path: string }
  | { event: "form_start"; form_id: string }
  | { event: "form_submit"; form_id: string }
  | { event: "outbound_click"; link_url: string };

declare global {
  interface Window {
    dataLayer: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
    // Current analytics consent, mirrored for the console motif.
    __fbConsent: ConsentState;
    // Console mirror ring buffer + dispatcher installed by the head bootstrap.
    __fbMirror?: (item: Record<string, unknown>) => void;
    // Ring buffer of mirrored events (persisted to sessionStorage).
    __fbEvents?: Record<string, unknown>[];
    // Injects GTM. Installed by the head bootstrap; called on consent grant
    // (basic consent mode: GTM never loads before consent).
    __fbLoadGtm?: () => void;
    // Injects the Cloudflare Web Analytics beacon. Same consent gate as GTM.
    __fbLoadCfBeacon?: () => void;
  }
}

export {};
