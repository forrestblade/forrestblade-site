/**
 * Central site configuration and copy constants.
 * Substituted placeholders from the brief live here so copy stays consistent.
 */

export const SITE = {
  name: "Forrest Blade",
  origin: "https://forrestblade.com",
  role: "Data lists, websites, and tracking and ads",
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

// Forrest's other sites, each on its own subdomain.
export const LISTS_HREF = "https://lists.forrestblade.com";
export const BLOG_HREF = "https://blog.forrestblade.com";
// Chat is an easter egg: typing "chat" on any page or the small mark in the
// footer opens it. It is deliberately not in the nav.
export const CHAT_HREF = "https://chat.forrestblade.com";

// Top nav. The first three are the things Forrest sells, in the same order
// as the doors on the home page. Absolute hrefs are his other subdomains.
export const NAV = [
  { href: LISTS_HREF, label: "Data lists" },
  { href: "/websites", label: "Websites" },
  { href: "/marketing", label: "Tracking & ads" },
  { href: "/proof", label: "Proof" },
  { href: "/about", label: "About" },
  { href: BLOG_HREF, label: "Blog" },
] as const;

// The three offer doors on the home page. ctaId is the cta_click id that
// fires when a door is used.
export const OFFERS = [
  {
    ctaId: "door_lists",
    name: "Data lists",
    href: LISTS_HREF,
    who: "For roofers, solar service companies, restoration crews and anyone who sells to new businesses.",
    what: "You get a spreadsheet of the homes or businesses that fit what you sell, like solar homes whose installer closed, solar homes that took big hail, or businesses that opened in the last 30 days. Most lists can be cut down to just the zip codes you work in.",
    linkLabel: "See the lists and prices",
    serviceType: "Data lists of homes and businesses",
  },
  {
    ctaId: "door_websites",
    name: "Websites",
    href: "/websites",
    who: "For local shops and small teams that need a site that brings in customers.",
    what: "I design it, build it and set up the tracking, so you can see whether the site is working. We agree on the price before I start, most sites take about two weeks, and everything is in your name at the end.",
    linkLabel: "See how a build works",
    serviceType: "Web design and development",
  },
  {
    ctaId: "door_marketing",
    name: "Tracking and ads",
    href: "/marketing",
    who: "For businesses that already have a site and spend money on marketing.",
    what: "I set up the tracking so the forms and phone calls from your site get counted. Then I run your Google and Meta ads and send a short report each month that says what your money brought in.",
    linkLabel: "See how it works",
    serviceType: "Conversion tracking and ad campaign management",
  },
] as const;

// Open source projects linked from the home page. Each body says what the
// project does in one or two sentences, using only what its public repo
// shows. lang is the languages its code is written in (also used for the
// structured data); post and docs are optional links.
type OpenSourceProject = {
  readonly name: string;
  readonly href: string;
  readonly lang: readonly string[];
  readonly body: string;
  readonly post?: string;
  readonly docs?: string;
};

export const OPEN_SOURCE: readonly OpenSourceProject[] = [
  {
    name: "valence",
    href: "https://github.com/valencets/valence",
    lang: ["TypeScript"],
    body: "Valence is a web framework for TypeScript. You describe the app in one config file and Valence builds the rest from that file, including the database tables, the admin panel and the API. I built it to teach myself how the pieces fit together.",
    post: `${BLOG_HREF}/valence`,
  },
  {
    name: "resultkit",
    href: "https://github.com/valencets/resultkit",
    lang: ["TypeScript"],
    body: "Resultkit is a small TypeScript library for handling errors. It treats errors as values with Ok, Err, map, andThen and match, so a function says in its type that it can fail.",
    post: `${BLOG_HREF}/resultkit`,
    docs: "https://valencets.github.io/resultkit/",
  },
];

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
