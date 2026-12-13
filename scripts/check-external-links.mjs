#!/usr/bin/env node
/**
 * Check the outside links of the built site in dist/.
 *
 * Collects every outside <a href> and JSON-LD url/sameAs in dist/*.html (see
 * scripts/lib/external-links.mjs), then asks each unique URL once: HEAD
 * first, GET if the server does not answer HEAD well. Redirects are followed
 * by hand so they can be reported. Requests to one host are spaced at least
 * DELAY_MS apart; different hosts run side by side.
 *
 * Results:
 *   ok           2xx with no redirect
 *   redirected   ended on 2xx after a redirect; the content should link the end URL
 *   dead         404, 410, other 4xx/5xx, DNS or connection failure, timeout
 *   not checked  401, 403, 429, 503, or a host on SKIP: the site does not
 *                answer scripts plainly, so nothing is concluded
 *
 * Exit 1 if any link is dead (or, with --strict, redirected). Not part of the
 * default CI run: outside servers flake. See .github/workflows/links.yml.
 *
 * Usage: node scripts/check-external-links.mjs [--strict] [distDir]
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { externalLinksIn } from "./lib/external-links.mjs";

const args = process.argv.slice(2);
const strict = args.includes("--strict");
const root = resolve(args.find((a) => !a.startsWith("--")) ?? "dist");
const DELAY_MS = Number(process.env.LINK_DELAY_MS ?? 1200);
const TIMEOUT_MS = 15000;
const MAX_REDIRECTS = 5;
const USER_AGENT = "forrestblade-site link check (+https://forrestblade.com)";

/** Hosts never fetched. Google search answers scripts with a bot check. */
const SKIP = [
  { test: (u) => /(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname === "/search", why: "Google search page, not fetched by policy" },
];

if (!existsSync(root)) {
  console.error(`check-external-links: ${root} does not exist; run npm run build first`);
  process.exit(2);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** url -> pages that link it */
const found = new Map();
const pages = walk(root).filter((f) => f.endsWith(".html"));
for (const file of pages) {
  const page = "/" + relative(root, file).split(sep).join("/");
  for (const link of externalLinksIn(readFileSync(file, "utf8"))) {
    if (!found.has(link)) found.set(link, new Set());
    found.get(link).add(page);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lastHit = new Map();
async function paced(host) {
  const wait = (lastHit.get(host) ?? 0) + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
}

async function request(url, method) {
  await paced(new URL(url).host);
  return fetch(url, {
    method,
    redirect: "manual",
    headers: { "user-agent": USER_AGENT, accept: "text/html,*/*" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** One hop: HEAD, falling back to GET when HEAD is refused or odd. */
async function hop(url) {
  let res = await request(url, "HEAD");
  if (res.status >= 400 && ![429, 503].includes(res.status)) {
    res = await request(url, "GET");
  }
  if (res.body) await res.body.cancel().catch(() => {});
  return res;
}

async function checkOne(raw) {
  const start = new URL(raw);
  const skip = SKIP.find((s) => s.test(start));
  if (skip) return { kind: "not checked", detail: skip.why };

  let url = raw;
  const chain = [];
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    let res;
    try {
      res = await hop(url);
    } catch (err) {
      const why = err?.cause?.code ?? err?.name ?? String(err);
      return { kind: "dead", detail: `${why}${chain.length ? ` after ${chain.join(" -> ")}` : ""}` };
    }
    const s = res.status;
    if (s >= 300 && s < 400 && res.headers.get("location")) {
      chain.push(`${s}`);
      url = new URL(res.headers.get("location"), url).href;
      continue;
    }
    if (s >= 200 && s < 300) {
      return chain.length
        ? { kind: "redirected", detail: `${chain.join(",")} -> ${url}` }
        : { kind: "ok", detail: `${s}` };
    }
    if ([401, 403, 429, 503].includes(s)) {
      return { kind: "not checked", detail: `${s}${chain.length ? ` at ${url}` : ""}` };
    }
    return { kind: "dead", detail: `${s}${chain.length ? ` at ${url}` : ""}` };
  }
  return { kind: "dead", detail: `more than ${MAX_REDIRECTS} redirects` };
}

const urls = [...found.keys()].sort();
const byHost = new Map();
for (const u of urls) {
  const h = new URL(u).host;
  if (!byHost.has(h)) byHost.set(h, []);
  byHost.get(h).push(u);
}

console.log(
  `check-external-links: ${urls.length} unique outside links on ${byHost.size} hosts in ${pages.length} pages, ${DELAY_MS} ms between requests to one host`,
);

const results = new Map();
await Promise.all(
  [...byHost.values()].map(async (list) => {
    for (const u of list) results.set(u, await checkOne(u));
  }),
);

const groups = { dead: [], redirected: [], "not checked": [], ok: [] };
for (const u of urls) groups[results.get(u).kind].push(u);

for (const kind of ["dead", "redirected", "not checked", "ok"]) {
  if (!groups[kind].length) continue;
  console.log(`\n${kind} (${groups[kind].length})`);
  for (const u of groups[kind]) {
    const where = kind === "ok" ? "" : `\n    on ${[...found.get(u)].join(", ")}`;
    console.log(`  ${u}  [${results.get(u).detail}]${where}`);
  }
}

const failing = groups.dead.length + (strict ? groups.redirected.length : 0);
console.log(
  `\ncheck-external-links: ${groups.ok.length} ok, ${groups.redirected.length} redirected, ${groups.dead.length} dead, ${groups["not checked"].length} not checked`,
);
process.exit(failing ? 1 : 0);
