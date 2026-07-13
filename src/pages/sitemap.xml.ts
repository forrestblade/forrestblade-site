/**
 * The sitemap, served at the conventional URL: /sitemap.xml
 *
 * Generated at build time as a real static route, so it exists in dist/
 * no matter how the build is invoked. Routes are derived from the page
 * files themselves; adding a page adds its sitemap entry automatically.
 * Noindex pages (/thanks, /404) are excluded.
 */
import type { APIRoute } from "astro";
import { SITE } from "../lib/site";

const EXCLUDE = new Set(["/thanks", "/404"]);

const pageFiles = import.meta.glob("./*.astro");
const routes = Object.keys(pageFiles)
  .map((p) => p.replace(/^\.\//, "/").replace(/\.astro$/, ""))
  .map((p) => (p === "/index" ? "/" : p))
  .filter((p) => !EXCLUDE.has(p))
  .sort();

export const GET: APIRoute = () => {
  const urls = routes
    .map((r) => `  <url><loc>${SITE.origin}${r}</loc></url>`)
    .join("\n");
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${urls}\n` +
    `</urlset>\n`;
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
