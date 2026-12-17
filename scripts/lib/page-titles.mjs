/**
 * Read the <title> out of built HTML. Used by scripts/check-titles.mjs.
 *
 * The text is entity-decoded and measured in characters (code points), which
 * is what a search result shows.
 */
import { decodeEntities } from "./meta-descriptions.mjs";

/** Search results cut page titles at roughly this many characters. */
export const MAX_TITLE = 60;

/** { text, length } for the first <title> in the HTML, or null if there is none. */
export function titleIn(html) {
  const m = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  if (!m) return null;
  const text = decodeEntities(m[1]).replace(/\s+/g, " ").trim();
  return { text, length: [...text].length };
}
