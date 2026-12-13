import { describe, expect, it } from "vitest";
import { externalLinksIn, isExternal } from "./external-links.mjs";

describe("isExternal", () => {
  it("keeps outside http(s) links, including this site's subdomains", () => {
    expect(isExternal("https://github.com/forrestblade")).toBe(true);
    expect(isExternal("https://blog.forrestblade.com/x")).toBe(true);
  });

  it("drops this site, relative links, other schemes and schema.org", () => {
    expect(isExternal("https://forrestblade.com/about")).toBe(false);
    expect(isExternal("https://www.forrestblade.com/")).toBe(false);
    expect(isExternal("/about")).toBe(false);
    expect(isExternal("mailto:mail@forrestblade.com")).toBe(false);
    expect(isExternal("https://schema.org")).toBe(false);
  });
});

describe("externalLinksIn", () => {
  it("reads anchors and JSON-LD url/sameAs, not script or link tags", () => {
    const html = `
      <link rel="preconnect" href="https://www.googletagmanager.com">
      <script src="https://static.cloudflareinsights.com/beacon.min.js"></script>
      <script>var u = "https://example.org/inline";</script>
      <script type="application/ld+json">{"@context":"https://schema.org","@type":"Person",
        "url":"https://forrestblade.com/","sameAs":["https://github.com/forrestblade","https://www.yelp.com/biz/x"]}</script>
      <a href="https://example.com/a?x=1&amp;y=2">a</a>
      <a class="c" href='/about'>b</a>
    `;
    expect(externalLinksIn(html)).toEqual([
      "https://github.com/forrestblade",
      "https://www.yelp.com/biz/x",
      "https://example.com/a?x=1&y=2",
    ]);
  });
});
