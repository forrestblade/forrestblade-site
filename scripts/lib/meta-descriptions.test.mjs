import { describe, expect, it } from "vitest";
import { MAX_DESCRIPTION, countCharacters, decodeEntities, descriptionsIn, tooLong } from "./meta-descriptions.mjs";

describe("decodeEntities", () => {
  it("decodes the named and numeric entities Astro writes", () => {
    expect(decodeEntities("McKinney &amp; DFW &#38; what&#39;s &#x27;x&#x27; &quot;q&quot;")).toBe(
      `McKinney & DFW & what's 'x' "q"`,
    );
  });

  it("leaves unknown entities as they are", () => {
    expect(decodeEntities("a &bogus; b")).toBe("a &bogus; b");
  });
});

describe("descriptionsIn", () => {
  it("reads name and property tags in any attribute order and quote style", () => {
    const html = `
      <meta charset="utf-8"><meta name="viewport" content="width=device-width">
      <meta name="description" content="One &amp; two">
      <meta content='Three' property="og:description">
      <meta name="twitter:description" content="Four">
      <meta property="og:title" content="Not a description">
    `;
    expect(descriptionsIn(html).map((d) => [d.key, d.text, d.length])).toEqual([
      ["description", "One & two", 9],
      ["og:description", "Three", 5],
      ["twitter:description", "Four", 4],
    ]);
  });

  it("reads a description that has a raw > in it", () => {
    const text = `Send it ${"x".repeat(150)} -> done > now`;
    const html = `<meta name="description" content="${text}"><meta property="og:description" content='a > b'>`;
    expect(descriptionsIn(html).map((d) => d.text)).toEqual([text, "a > b"]);
    expect(tooLong(html).map((d) => d.key)).toEqual(["description"]);
  });

  it("counts characters after decoding, not bytes or entity text", () => {
    const [d] = descriptionsIn(`<meta name="description" content="what&#39;s · é">`);
    expect(d.length).toBe(10);
  });
});

describe("character counting", () => {
  it("counts an astral character once, not as two UTF-16 units", () => {
    const [d] = descriptionsIn(`<meta name="description" content="a😀b">`);
    expect(d.length).toBe(3);
    expect(countCharacters("😀")).toBe(1);
  });

  it("passes 160 emoji and fails 161", () => {
    const meta = (n) => `<meta name="description" content="${"😀".repeat(n)}">`;
    expect(tooLong(meta(MAX_DESCRIPTION))).toEqual([]);
    expect(tooLong(meta(MAX_DESCRIPTION + 1))).toHaveLength(1);
  });
});

describe("tooLong", () => {
  const meta = (n) => `<meta name="description" content="${"x".repeat(n)}">`;

  it("allows exactly the limit and flags one character over", () => {
    expect(MAX_DESCRIPTION).toBe(160);
    expect(tooLong(meta(160))).toEqual([]);
    expect(tooLong(meta(161)).map((d) => d.length)).toEqual([161]);
  });

  it("counts an entity as the one character it stands for", () => {
    expect(tooLong(`<meta name="description" content="${"x".repeat(159)}&amp;">`)).toEqual([]);
  });
});
