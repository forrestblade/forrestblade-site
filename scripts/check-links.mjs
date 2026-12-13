#!/usr/bin/env node
/**
 * Check the internal links of the built site in dist/.
 *
 * Reads every HTML file plus sitemap.xml and checks that each same-site link
 * resolves to a file in dist/, a redirect source in dist/_redirects, or a
 * Pages Function under functions/. Fragments (#id) must match an id or name
 * on the target page. Same-site means root-relative, relative, or an absolute
 * URL on SITE_HOST (canonical, og:url, og:image, sitemap <loc>).
 *
 * External links are not fetched here: they make CI flaky and depend on other
 * people's servers. scripts/check-external-links.mjs (npm run
 * check:links:external) checks them on its own, outside the default CI run.
 *
 * Usage: node scripts/check-links.mjs [distDir]   (default: dist)
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, resolve, sep } from "node:path";

const SITE_HOST = "forrestblade.com";
const root = resolve(process.argv[2] ?? "dist");
const functionsDir = resolve("functions");

if (!existsSync(root)) {
  console.error(`check-links: ${root} does not exist; run npm run build first`);
  process.exit(2);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(root);
const toUrlPath = (file) => "/" + relative(root, file).split(sep).join("/");

/** Redirect sources from dist/_redirects count as valid targets. */
const redirects = new Set();
const redirectsFile = join(root, "_redirects");
if (existsSync(redirectsFile)) {
  for (const line of readFileSync(redirectsFile, "utf8").split("\n")) {
    const src = line.trim().split(/\s+/)[0];
    if (src && !src.startsWith("#")) redirects.add(src);
  }
}

/** Pages Functions: functions/api/audit.ts serves /api/audit. */
const functionRoutes = new Set();
if (existsSync(functionsDir)) {
  for (const f of walk(functionsDir)) {
    if (!/\.(ts|js)$/.test(f) || /\.test\.(ts|js)$/.test(f)) continue;
    const route = "/" + relative(functionsDir, f).split(sep).join("/");
    functionRoutes.add(route.replace(/\.(ts|js)$/, "").replace(/\/index$/, "") || "/");
  }
}

/** Map a URL path to the file Cloudflare Pages would serve, or null. */
function resolveFile(urlPath) {
  let p;
  try {
    p = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const candidates = p.endsWith("/")
    ? [p + "index.html"]
    : [p, p + ".html", p + "/index.html"];
  for (const c of candidates) {
    const f = join(root, ...c.split("/"));
    if (f.startsWith(root) && existsSync(f) && statSync(f).isFile()) return f;
  }
  return null;
}

const idCache = new Map();
function idsOf(file) {
  if (!idCache.has(file)) {
    const html = readFileSync(file, "utf8");
    const ids = new Set();
    for (const m of html.matchAll(/\s(?:id|name)\s*=\s*["']([^"']+)["']/g)) ids.add(m[1]);
    idCache.set(file, ids);
  }
  return idCache.get(file);
}

/** Pull link-like values out of one HTML file. */
function linksIn(html) {
  const out = [];
  // Drop inline scripts and JSON-LD so their strings are not read as links.
  const body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  for (const m of body.matchAll(/\s(href|src|action|content)\s*=\s*(["'])(.*?)\2/gis)) {
    const [, attr, , value] = m;
    if (attr.toLowerCase() === "content") {
      // Only meta content that is an absolute URL on this site.
      if (new RegExp(`^https?://(www\\.)?${SITE_HOST.replace(".", "\\.")}/`).test(value)) out.push(value);
    } else {
      out.push(value);
    }
  }
  for (const m of body.matchAll(/\ssrcset\s*=\s*(["'])(.*?)\1/gis)) {
    for (const part of m[2].split(",")) {
      const url = part.trim().split(/\s+/)[0];
      if (url) out.push(url);
    }
  }
  return out.map((v) => v.replace(/&amp;/g, "&").trim());
}

const problems = [];
let checked = 0;

function check(fromFile, raw) {
  if (!raw || raw.startsWith("data:")) return;
  if (/^(mailto|tel|javascript|sms):/i.test(raw)) return;

  const fromUrl = new URL(toUrlPath(fromFile), `https://${SITE_HOST}`);
  let url;
  try {
    url = new URL(raw, fromUrl);
  } catch {
    problems.push(`${toUrlPath(fromFile)}: unparseable link ${raw}`);
    return;
  }
  if (!/^https?:$/.test(url.protocol)) return;
  if (url.hostname.replace(/^www\./, "") !== SITE_HOST) return; // external

  checked++;
  const path = posix.normalize(url.pathname);
  if (functionRoutes.has(path) || redirects.has(path)) return;

  const target = resolveFile(path);
  if (!target) {
    problems.push(`${toUrlPath(fromFile)}: broken link ${raw}`);
    return;
  }
  const frag = url.hash.slice(1);
  if (frag && target.endsWith(".html") && !idsOf(target).has(decodeURIComponent(frag))) {
    problems.push(`${toUrlPath(fromFile)}: missing anchor ${raw}`);
  }
}

const htmlFiles = files.filter((f) => f.endsWith(".html"));
for (const file of htmlFiles) {
  for (const link of linksIn(readFileSync(file, "utf8"))) check(file, link);
}

const sitemap = join(root, "sitemap.xml");
if (existsSync(sitemap)) {
  for (const m of readFileSync(sitemap, "utf8").matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    check(sitemap, m[1]);
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\ncheck-links: ${problems.length} problem(s) in ${checked} internal links`);
  process.exit(1);
}
console.log(
  `check-links: ${checked} internal links in ${htmlFiles.length} pages and the sitemap, all resolve`,
);
