#!/usr/bin/env node
/**
 * Accessibility check of the built site in dist/ with axe-core.
 *
 * Serves dist/ on a local port, opens every page in headless Chrome at a
 * desktop and a phone width with reduced motion (so scroll-in content is
 * already in place), scrolls it once, and runs axe with the WCAG 2.x A and
 * AA rules plus axe's best practices. Third-party requests are blocked: only
 * the site's own markup is checked.
 *
 * Any violation fails the check, except the ones in KNOWN, which are open
 * design decisions and are printed as warnings. "Incomplete" results (axe
 * could not decide, e.g. text over images) are not failures.
 *
 * Chrome: CHROME_PATH, else the usual install paths on macOS and Linux
 * (GitHub's ubuntu runners ship Google Chrome).
 *
 * Usage: node scripts/check-a11y.mjs [distDir]   (default: dist)
 */
import { createServer } from "node:http";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join, resolve, sep } from "node:path";
import puppeteer from "puppeteer-core";

const root = resolve(process.argv[2] ?? "dist");
if (!existsSync(root)) {
  console.error(`check-a11y: ${root} does not exist; run npm run build first`);
  process.exit(2);
}

/**
 * Violations that need a design decision, so they warn instead of fail.
 * Each entry: axe rule id, page path, and either a substring of the
 * element's selector or a RegExp the whole selector must match. Remove an
 * entry once its decision is made and applied.
 */
const KNOWN = [
  // Small "(if you have one)" / "(optional)" hints at muted/70 on the dark
  // form panel: 3.96:1, needs 4.5:1.
  { rule: "color-contrast", page: "/audit", target: ".text-muted\\/70" },
  // Rows 8 and older of the decorative dataLayer console are dimmed to
  // opacity 0.72: the timestamp (3.59:1) and the param names (4.16:1) fall
  // under 4.5:1. Only those two elements, only in those rows.
  {
    rule: "color-contrast",
    page: "/marketing",
    target:
      /^\.console-row\[data-state="\w+"\]:nth-child\((?:[89]|[1-9]\d+)\) > (?:\.console-t|\.console-params > \.console-kv:nth-child\(\d+\) > b)$/,
  },
];

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 900 },
  { name: "phone", width: 390, height: 844, isMobile: true, hasTouch: true },
];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
  ".txt": "text/plain",
};

/** Map a URL path to a file the way Cloudflare Pages serves build.format "file". */
function fileFor(urlPath) {
  const p = decodeURIComponent(urlPath.split(/[?#]/)[0]);
  for (const candidate of [p, `${p}.html`, join(p, "index.html")]) {
    const f = resolve(root, `.${candidate}`);
    if ((f === root || f.startsWith(root + sep)) && existsSync(f) && statSync(f).isFile()) {
      return f;
    }
  }
  return null;
}

const server = createServer((req, res) => {
  const f = fileFor(req.url ?? "/");
  if (!f) {
    res.writeHead(404, { "content-type": TYPES[".html"] });
    res.end(readFileSync(join(root, "404.html")));
    return;
  }
  res.writeHead(200, { "content-type": TYPES[extname(f)] ?? "application/octet-stream" });
  res.end(readFileSync(f));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`;

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];
  return candidates.find((c) => c && existsSync(c));
}
const executablePath = findChrome();
if (!executablePath) {
  console.error("check-a11y: no Chrome found; set CHROME_PATH");
  server.close();
  process.exit(2);
}

const pages = readdirSync(root)
  .filter((f) => f.endsWith(".html"))
  .map((f) => (f === "index.html" ? "/" : `/${f.slice(0, -5)}`))
  .sort();

/** Index of the KNOWN entry that covers this violation, or -1. */
const knownIndex = (page, rule, target) =>
  KNOWN.findIndex(
    (k) =>
      k.rule === rule &&
      k.page === page &&
      (k.target instanceof RegExp ? k.target.test(target) : target.includes(k.target)),
  );
// KNOWN entries that covered at least one violation in this run. An entry
// that covers nothing fails the check, so a fixed decision gets its entry
// removed and an entry cannot silently stop matching.
const usedKnown = new Set();

// The /marketing console shows events as they fire, newest first, and dims
// rows 8 and older. A fresh page load shows one row, so the check fires
// enough spec events to fill it and the dimmed rows are audited too.
const CONSOLE_FILL = 12;
async function fillConsole(page) {
  await page.evaluate((n) => {
    if (!document.getElementById("console-lines")) return;
    for (let i = 0; i < n; i++) {
      window.dispatchEvent(
        new CustomEvent("fb:event", {
          detail: { event: "cta_click", cta_id: `check_${i}`, cta_location: "a11y", __ts: Date.now() },
        }),
      );
    }
  }, CONSOLE_FILL);
}

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  // Ubuntu 24.04 runners block the user namespaces Chrome's sandbox needs.
  // The pages are this repo's own build served from localhost.
  args: ["--no-first-run", "--no-default-browser-check", ...(process.env.CI ? ["--no-sandbox"] : [])],
});

/** Run axe on one page at one viewport; returns its violations. */
async function audit(vp, path) {
  const page = await browser.newPage();
  try {
    await page.setViewport(vp);
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setRequestInterception(true);
    page.on("request", (r) =>
      r.url().startsWith(origin) || r.url().startsWith("data:") ? r.continue() : r.abort(),
    );
    await page.goto(origin + path, { waitUntil: "networkidle0" });
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 30));
      }
      window.scrollTo(0, 0);
    });
    await fillConsole(page);
    await new Promise((r) => setTimeout(r, 300));
    await page.evaluate(axeSource);
    const result = await page.evaluate(
      (tags) => window.axe.run(document, { runOnly: { type: "tag", values: tags } }),
      TAGS,
    );
    return result.violations;
  } finally {
    await page.close();
  }
}

const jobs = VIEWPORTS.flatMap((vp) => pages.map((path) => ({ vp, path })));
const CONCURRENCY = 4;
let failures = 0;
let warnings = 0;
try {
  for (let i = 0; i < jobs.length; i += CONCURRENCY) {
    const batch = jobs.slice(i, i + CONCURRENCY);
    const results = await Promise.all(batch.map(({ vp, path }) => audit(vp, path)));
    batch.forEach(({ vp, path }, j) => {
      for (const v of results[j]) {
        for (const node of v.nodes) {
          const target = node.target.join(" ");
          const k = knownIndex(path, v.id, target);
          const known = k !== -1;
          if (known) usedKnown.add(k);
          if (known) warnings++;
          else failures++;
          console.log(
            `${known ? "warn" : "FAIL"} ${vp.name} ${path} ${v.id}: ${target}\n     ${v.help}`,
          );
        }
      }
    });
  }
} finally {
  await browser.close();
  server.close();
}

KNOWN.forEach((k, i) => {
  if (usedKnown.has(i)) return;
  failures++;
  console.log(
    `FAIL KNOWN entry ${i} (${k.rule} on ${k.page}) matched nothing: remove it, or fix the check so it reaches that element`,
  );
});

const checked = `${pages.length} pages at ${VIEWPORTS.length} widths`;
if (failures) {
  console.error(`check-a11y: ${failures} violation(s), ${warnings} known, in ${checked}`);
  process.exit(1);
}
console.log(`check-a11y: no new violations in ${checked} (${warnings} known, see KNOWN)`);
