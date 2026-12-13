/**
 * Pull outside links out of built HTML. Used by scripts/check-external-links.mjs.
 *
 * Collected: every <a href> that is an absolute http(s) URL off SITE_HOST, and
 * every "url", "sameAs" or "@id" string in JSON-LD blocks (the structured data
 * search engines follow). Not collected: script, link and img src values
 * (third-party tags and preconnects are not links a visitor follows) and
 * schema.org vocabulary URLs.
 */

export const SITE_HOST = "forrestblade.com";

const IGNORE_HOSTS = new Set(["schema.org"]);

/** True for an absolute http(s) URL whose host is not this site's apex or www. */
export function isExternal(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (!/^https?:$/.test(url.protocol)) return false;
  const host = url.hostname.replace(/^www\./, "");
  if (host === SITE_HOST) return false;
  if (IGNORE_HOSTS.has(host)) return false;
  return true;
}

const decode = (s) =>
  s.replace(/&amp;/g, "&").replace(/&#38;/g, "&").replace(/&quot;/g, '"').trim();

function jsonLdUrls(node, out) {
  if (Array.isArray(node)) {
    for (const n of node) jsonLdUrls(n, out);
  } else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (["url", "sameAs", "@id"].includes(key)) {
        for (const v of [value].flat()) if (typeof v === "string") out.push(v);
      }
      if (typeof value === "object") jsonLdUrls(value, out);
    }
  }
}

/** Outside links in one HTML document, in order, duplicates kept. */
export function externalLinksIn(html) {
  const out = [];
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      jsonLdUrls(JSON.parse(m[1]), out);
    } catch {
      // Malformed JSON-LD is a different check's problem.
    }
  }
  const body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  for (const m of body.matchAll(/<a\b[^>]*?\shref\s*=\s*(["'])(.*?)\1/gis)) out.push(decode(m[2]));
  return out.map(decode).filter(isExternal);
}
