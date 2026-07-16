/**
 * Submit all sitemap URLs to IndexNow (Bing, Yandex, Naver, Seznam).
 *
 * Usage:  node scripts/submit-indexnow.mjs [url ...]
 *   - With no args, submits every URL in the live sitemap.
 *   - With args, submits just those URLs (absolute or path-only).
 *
 * The IndexNow key is auto-detected from the public/<32-hex>.txt key file,
 * which must be deployed (Bing fetches it to verify ownership). Response
 * 200/202 = accepted. There is no per-URL status; check Bing Webmaster
 * Tools for crawl/index state afterwards.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ORIGIN = "https://forrestblade.com";
const HOST = "forrestblade.com";
const ENDPOINT = "https://api.indexnow.org/indexnow";

const publicDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const keyFile = readdirSync(publicDir).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) {
  console.error("No IndexNow key file (public/<32-hex>.txt) found.");
  process.exit(1);
}
const key = readFileSync(join(publicDir, keyFile), "utf8").trim();

let urlList;
if (process.argv.length > 2) {
  urlList = process.argv.slice(2).map((u) => (u.startsWith("http") ? u : ORIGIN + u));
} else {
  const xml = await (await fetch(`${ORIGIN}/sitemap.xml`)).text();
  urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

console.log(`Submitting ${urlList.length} URL(s) to IndexNow:`);
for (const u of urlList) console.log("  " + u);

const res = await fetch(ENDPOINT, {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({
    host: HOST,
    key,
    keyLocation: `${ORIGIN}/${keyFile}`,
    urlList,
  }),
});

console.log(`\nIndexNow response: ${res.status} ${res.statusText}`);
if (res.status === 200 || res.status === 202) {
  console.log("Accepted. Bing will fetch the key file and crawl the URLs.");
} else {
  console.error(await res.text());
  process.exit(1);
}
