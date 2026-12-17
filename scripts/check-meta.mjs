#!/usr/bin/env node
/**
 * Fail when a built page has a meta description longer than 160 characters.
 *
 * Search results cut descriptions at roughly 160 characters, so a longer one
 * loses its end. Checks name="description", og:description and
 * twitter:description in every HTML file under dist/.
 *
 * Usage: node scripts/check-meta.mjs [distDir]   (default: dist)
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { MAX_DESCRIPTION, descriptionsIn } from "./lib/meta-descriptions.mjs";

const root = resolve(process.argv[2] ?? "dist");

if (!existsSync(root)) {
  console.error(`check-meta: ${root} does not exist; run npm run build first`);
  process.exit(2);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const pages = walk(root).filter((f) => f.endsWith(".html"));
if (pages.length === 0) {
  console.error(`check-meta: no HTML files in ${root}`);
  process.exit(2);
}

let checked = 0;
const failures = [];
for (const file of pages) {
  const page = "/" + relative(root, file).split(sep).join("/");
  for (const d of descriptionsIn(readFileSync(file, "utf8"))) {
    checked++;
    if (d.length > MAX_DESCRIPTION) failures.push({ page, ...d });
  }
}

for (const f of failures) {
  console.error(`${f.page}: ${f.key} is ${f.length} characters (max ${MAX_DESCRIPTION}): ${f.text}`);
}
console.log(
  `check-meta: ${pages.length} pages, ${checked} description tags, ${failures.length} over ${MAX_DESCRIPTION} characters`,
);
process.exit(failures.length ? 1 : 0);
