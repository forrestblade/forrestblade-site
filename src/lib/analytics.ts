// Typed dataLayer helper. Every component pushes through track() so event
// names and params stay consistent with the spec in MEASUREMENT.md.
import type { FbEvent } from "./events";

/** Push a spec event to the dataLayer, and mirror it into the event panel on /marketing. */
export function track(payload: FbEvent): void {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ ...payload });
  // Mirror a clean copy into the console panel (single source, no double-fire).
  try {
    window.__fbMirror?.({ ...payload });
  } catch {
    /* console panel is non-critical */
  }
}

export function trackCta(ctaId: string, ctaLocation: string): void {
  track({ event: "cta_click", cta_id: ctaId, cta_location: ctaLocation });
}

export function trackFormStart(formId: string): void {
  track({ event: "form_start", form_id: formId });
}

export function trackFormSubmit(formId: string): void {
  track({ event: "form_submit", form_id: formId });
}

/**
 * First-touch attribution, captured once per session on whatever page the
 * visitor lands on. First-party only (sessionStorage), read back by the audit
 * form so the lead's source travels with it to HubSpot and the notification
 * email. Disclosed on /how-this-site-is-measured and next to the form.
 */
const ATTRIB_KEY = "fb_attrib";

export function captureAttribution(): void {
  try {
    if (sessionStorage.getItem(ATTRIB_KEY)) return;
    const params = new URLSearchParams(window.location.search);
    const data: Record<string, string> = {
      landing_page: window.location.pathname + window.location.search,
      referrer: document.referrer || "",
      utm_source: params.get("utm_source") || "",
      utm_medium: params.get("utm_medium") || "",
      utm_campaign: params.get("utm_campaign") || "",
      utm_term: params.get("utm_term") || "",
      utm_content: params.get("utm_content") || "",
      gclid: params.get("gclid") || "",
    };
    sessionStorage.setItem(ATTRIB_KEY, JSON.stringify(data));
  } catch {
    /* storage blocked: the lead still works, just without source data */
  }
}

export function readAttribution(): Record<string, string> | null {
  try {
    const raw = sessionStorage.getItem(ATTRIB_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * section_view: fires once per section per page load, when the element that
 * carries data-section-view (the section's heading) scrolls into view. Keep
 * the attribute on a compact element: at threshold 0.5 an element taller
 * than twice the viewport would never fire.
 */
function initSectionViews(): void {
  const els = document.querySelectorAll<HTMLElement>("[data-section-view]");
  if (!els.length || !("IntersectionObserver" in window)) return;
  const seen = new Set<string>();
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        io.unobserve(entry.target);
        const id = entry.target.getAttribute("data-section-view") || "";
        if (!id || seen.has(id)) continue;
        seen.add(id);
        track({ event: "section_view", section_id: id });
      }
    },
    { threshold: 0.5 },
  );
  els.forEach((el) => io.observe(el));
}

/**
 * Site-wide automatic tracking: attribution capture, section views, scroll
 * depth (50/90), and outbound clicks. Wired once from BaseLayout. Kept tiny
 * to protect the JS budget.
 */
export function initAutoTracking(): void {
  if (typeof window === "undefined") return;

  captureAttribution();
  initSectionViews();

  // Scroll depth at 50 and 90 percent of scrollable page height.
  const fired = new Set<number>();
  const thresholds: Array<50 | 90> = [50, 90];

  const onScroll = () => {
    const doc = document.documentElement;
    const scrollable = doc.scrollHeight - window.innerHeight;
    if (scrollable <= 0) return;
    const percent = (window.scrollY / scrollable) * 100;
    for (const t of thresholds) {
      if (percent >= t && !fired.has(t)) {
        fired.add(t);
        track({
          event: "scroll_depth",
          percent: t,
          page_path: window.location.pathname,
        });
      }
    }
    if (fired.size === thresholds.length) {
      window.removeEventListener("scroll", onScroll);
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  // Outbound clicks: any anchor to a different host.
  document.addEventListener(
    "click",
    (e) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (!/^https?:\/\//i.test(href)) return;
      try {
        const url = new URL(href, window.location.href);
        if (url.host !== window.location.host) {
          track({ event: "outbound_click", link_url: url.href });
        }
      } catch {
        /* ignore malformed URLs */
      }
    },
    { capture: true },
  );
}
