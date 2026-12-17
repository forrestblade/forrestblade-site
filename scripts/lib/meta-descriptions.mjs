/**
 * Read meta descriptions out of built HTML. Used by scripts/check-meta.mjs.
 *
 * Collected: every <meta> whose name or property is "description",
 * "og:description" or "twitter:description", in any attribute order and
 * with either quote style. The content is entity-decoded and measured in
 * characters (code points), which is what a search result shows.
 */

/** Search results cut descriptions at roughly this many characters. */
export const MAX_DESCRIPTION = 160;

const KEYS = new Set(["description", "og:description", "twitter:description"]);

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };

/** Decode the entities Astro writes into attribute values. */
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, body) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return NAMED[body.toLowerCase()] ?? whole;
  });
}

/** Length in characters (code points); an emoji counts once, not as two UTF-16 units. */
export function countCharacters(text) {
  return [...text].length;
}

function attrs(tag) {
  const out = {};
  for (const m of tag.matchAll(/([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    out[m[1].toLowerCase()] = m[2] ?? m[3];
  }
  return out;
}

/** [{ key, text, length }] for each description meta tag in the HTML. */
export function descriptionsIn(html) {
  const found = [];
  // A quoted value may hold a raw ">" (Astro escapes only & and " in attributes).
  for (const m of html.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const a = attrs(m[0]);
    const key = (a.name ?? a.property ?? "").toLowerCase();
    if (!KEYS.has(key) || a.content === undefined) continue;
    const text = decodeEntities(a.content);
    found.push({ key, text, length: countCharacters(text) });
  }
  return found;
}

/** The description tags in the HTML that are longer than max. */
export function tooLong(html, max = MAX_DESCRIPTION) {
  return descriptionsIn(html).filter((d) => d.length > max);
}
