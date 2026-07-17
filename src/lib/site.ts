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
  // Phone. E.164 for tel: links and structured data; display for humans.
  phone: "(972) 815-7910",
  phoneE164: "+19728157910",
  city: "McKinney, TX",
  region: "TX",
  locality: "McKinney",
  years: 8,
  // Single tag pipe. Supplied via PUBLIC_GTM_ID at build time. Deliberately
  // no hardcoded fallback: a fork or preview build without the env var must
  // never send data to the production container. GA4 and Clarity are
  // configured inside GTM, not in this codebase.
  gtmId: import.meta.env.PUBLIC_GTM_ID || "",
  // Cloudflare Web Analytics, loaded manually and consent-gated like GTM
  // (the dashboard's automatic injection must stay OFF: edge-injected
  // scripts cannot be gated). Token comes from the manual-setup snippet in
  // the Cloudflare dashboard. No fallback, same reasoning as gtmId.
  cfBeaconToken: import.meta.env.PUBLIC_CF_BEACON_TOKEN || "",
  // Public Turnstile site key (safe to expose; it is rendered in the browser).
  // No fallback for the same reason as gtmId.
  turnstileSiteKey: import.meta.env.PUBLIC_TURNSTILE_SITE_KEY || "",
  // Local SEO. Based in McKinney; works remotely across the DFW metro + North TX.
  geo: { lat: 33.1976, lng: -96.6153 },
  serviceRegion: "Dallas-Fort Worth metroplex and North Texas",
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

// City landing pages. Linked from the footer's "Service areas" block on
// every page (deliberately not in the main nav), so they are crawlable
// without crowding the primary navigation.
export const SERVICE_AREA_PAGES = [
  { href: "/web-design-mckinney", label: "Web designer in McKinney" },
  { href: "/web-design-frisco", label: "Web design in Frisco" },
  { href: "/web-design-plano", label: "Web design in Plano" },
  { href: "/web-design-allen", label: "Web design in Allen" },
  { href: "/web-design-dfw", label: "Web design across DFW" },
] as const;

export const NAV = [
  { href: "/services", label: "Services" },
  { href: "/proof", label: "Proof" },
  { href: "/about", label: "About" },
  { href: "/how-this-site-is-measured", label: "How it's measured" },
] as const;

// Primary CTA text, used everywhere. Kept plain so it reads the same to a
// local shop owner and a marketing lead.
export const CTA_LABEL = "Start with an audit";
export const CTA_HREF = "/audit";

// Self-serve scanner. Free martech / ad-tracking scan on its own subdomain.
// Instant, no form: the "see for yourself" complement to the audit CTA.
export const SCAN_LABEL = "Scan your site's ad tracking";
export const SCAN_HREF = "https://scan.forrestblade.com";

/**
 * Normalize Astro.url.pathname to the clean, extensionless, no-trailing-slash
 * form used by the sitemap, canonicals, and nav matching.
 *
 * With build.format "file", pathnames carry a ".html" suffix at build time
 * (e.g. "/web-design-mckinney.html", "/index.html"), while Cloudflare Pages
 * serves them at the clean URL. The "/index.html" segment is anchored on the
 * preceding slash so a route legitimately ending in "index" is not mangled.
 */
export function cleanPath(pathname: string): string {
  return (
    pathname
      .replace(/\/index\.html$/, "/")
      .replace(/\.html$/, "")
      .replace(/\/+$/, "") || "/"
  );
}
