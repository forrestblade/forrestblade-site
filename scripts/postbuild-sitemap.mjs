/**
 * Publish the sitemap at the conventional URL.
 *
 * @astrojs/sitemap writes sitemap-index.xml + sitemap-0.xml and offers no
 * option for a plain /sitemap.xml. This site fits comfortably in one file,
 * so the urlset (sitemap-0.xml) is copied to /sitemap.xml, which is what
 * robots.txt points at. The index files stay put for anything that already
 * knows about them.
 */
import { copyFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const src = join(dist, "sitemap-0.xml");
const out = join(dist, "sitemap.xml");

if (existsSync(src)) {
  copyFileSync(src, out);
  console.log("[sitemap] dist/sitemap.xml published from sitemap-0.xml");
} else {
  console.warn("[sitemap] sitemap-0.xml not found; /sitemap.xml not created");
}
