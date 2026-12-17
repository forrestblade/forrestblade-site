#!/usr/bin/env node
/**
 * Fail when a built page has a <title> longer than 60 characters.
 *
 * Search results cut page titles at roughly 60 characters, so a longer one
 * loses its end, which is where the brand name sits. Also fails when a page
 * has no title at all.
 *
 * Usage: node scripts/check-titles.mjs [distDir]   (default: dist)
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { MAX_TITLE, titleIn } from "./lib/page-titles.mjs";

const root = resolve(process.argv[2] ?? "dist");

if (!existsSync(root)) {
  console.error(`check-titles: ${root} does not exist; run npm run build first`);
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
  console.error(`check-titles: no HTML files in ${root}`);
  process.exit(2);
}

let failures = 0;
for (const file of pages) {
  const page = "/" + relative(root, file).split(sep).join("/");
  const t = titleIn(readFileSync(file, "utf8"));
  if (!t) {
    failures++;
    console.error(`${page}: no <title>`);
  } else if (t.length > MAX_TITLE) {
    failures++;
    console.error(`${page}: title is ${t.length} characters (max ${MAX_TITLE}): ${t.text}`);
  }
}
console.log(`check-titles: ${pages.length} pages, ${failures} failing (max ${MAX_TITLE} characters)`);
process.exit(failures ? 1 : 0);
