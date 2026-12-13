// First-party consent handling for the dismissible banner.
// Consent Mode v2 defaults are set to denied in the head bootstrap BEFORE GTM
// loads. This module only handles the user's interactive choice and persists
// it for 12 months. Consent always wins over the console motif.
import { track } from "./analytics";
import type { ConsentState } from "./events";

const COOKIE = "fb_consent";
const ONE_YEAR = 60 * 60 * 24 * 365;

export function readConsent(): ConsentState | null {
  const match = document.cookie.match(/(?:^|;\s*)fb_consent=([^;]+)/);
  if (!match) return null;
  const value = decodeURIComponent(match[1]);
  return value === "granted" || value === "denied" ? value : null;
}

function persist(state: ConsentState): void {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE}=${state}; Max-Age=${ONE_YEAR}; Path=/; SameSite=Lax${secure}`;
}

/**
 * Map a decision to Consent Mode v2 signals. Accept grants analytics_storage
 * ONLY. Advertising signals (ad_storage, ad_user_data, ad_personalization)
 * stay denied permanently: this site runs no ad pixels, and the banner
 * promises analytics, so that is all Accept may grant.
 */
function consentSignals(state: ConsentState) {
  return {
    analytics_storage: state === "granted" ? "granted" : "denied",
  };
}

/** Apply a choice: update Consent Mode, persist, load GTM, emit event. */
export function applyConsent(state: ConsentState): void {
  persist(state);
  window.__fbConsent = state;
  if (typeof window.gtag === "function") {
    window.gtag("consent", "update", consentSignals(state));
  }
  // Basic consent mode: GTM is only injected once consent is granted. The
  // consent_update push below is queued in the dataLayer and processed the
  // moment the container loads.
  if (state === "granted") {
    window.__fbLoadGtm?.();
    window.__fbLoadCfBeacon?.();
  }
  // Push the spec event AFTER consent has updated so downstream tags respect it.
  track({ event: "consent_update", consent_state: state });
}

/** Show the banner only when there is no stored choice, then wire buttons. */
export function initConsentBanner(): void {
  const banner = document.getElementById("consent-banner");
  if (!banner) return;

  if (readConsent() !== null) {
    banner.remove();
    return;
  }

  banner.hidden = false;

  // The banner is fixed to the bottom edge, so it would cover whatever
  // keyboard focus lands on behind it (WCAG 2.4.11). While it is up, keep
  // its height as scroll padding, and as room under the footer so the last
  // links can scroll clear of it. Both go away with the banner.
  const root = document.documentElement;
  const reserve = () => {
    const h = `${banner.offsetHeight}px`;
    root.style.scrollPaddingBottom = h;
    document.body.style.paddingBottom = h;
  };
  reserve();
  const ro =
    typeof ResizeObserver === "function" ? new ResizeObserver(reserve) : null;
  ro?.observe(banner);

  const decide = (state: ConsentState) => {
    applyConsent(state);
    ro?.disconnect();
    root.style.scrollPaddingBottom = "";
    document.body.style.paddingBottom = "";
    banner.hidden = true;
    banner.remove();
    // Return focus to the document so keyboard users are not stranded.
    document.getElementById("main")?.focus?.();
  };

  banner
    .querySelector<HTMLButtonElement>("[data-consent-accept]")
    ?.addEventListener("click", () => decide("granted"));
  banner
    .querySelector<HTMLButtonElement>("[data-consent-decline]")
    ?.addEventListener("click", () => decide("denied"));
}
