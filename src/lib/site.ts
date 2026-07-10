/**
 * Central site configuration and copy constants.
 * Substituted placeholders from the brief live here so copy stays consistent.
 */

export const SITE = {
  name: "Forrest Blade",
  domain: "forrestblade.com",
  origin: "https://forrestblade.com",
  role: "Websites that work, and prove it",
  email: "mail@forrestblade.com",
  city: "McKinney, TX",
  region: "TX",
  locality: "McKinney",
  years: 8,
  // Single tag pipe. Real container is supplied via PUBLIC_GTM_ID at build time.
  gtmId: import.meta.env.PUBLIC_GTM_ID || "GTM-N67SX2N9",
  // GA4 measurement ID, loaded directly (Consent Mode gated) so analytics works
  // without requiring a GA4 tag to be configured inside GTM first.
  ga4Id: import.meta.env.PUBLIC_GA4_ID || "G-YQRCT6LB0E",
  // Public Turnstile site key (safe to commit; it is rendered in the browser).
  turnstileSiteKey:
    import.meta.env.PUBLIC_TURNSTILE_SITE_KEY || "0x4AAAAAADyyePsm5r7WUbWO",
  price: "$1000",
  priceNumeric: "1000",
  // Local SEO. Based in McKinney; works remotely across the DFW metro + North TX.
  geo: { lat: 33.1976, lng: -96.6153 },
  serviceRegion: "Dallas\u2013Fort Worth metroplex and North Texas",
  serviceAreas: [
    "McKinney",
    "Frisco",
    "Plano",
    "Allen",
    "Prosper",
    "Dallas",
    "Fort Worth",
    "Denton",
    "Richardson",
    "Arlington",
  ],
} as const;

export const NAV = [
  { href: "/services", label: "Services" },
  { href: "/about", label: "About" },
  { href: "/how-this-site-is-measured", label: "How this site is measured" },
] as const;

// Primary CTA text, used everywhere. Kept plain so it reads the same to a
// local shop owner and a marketing lead.
export const CTA_LABEL = "Get a free 5-minute website check";
export const CTA_HREF = "/audit";
