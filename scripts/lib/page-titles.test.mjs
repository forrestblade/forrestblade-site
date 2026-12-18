import { describe, expect, it } from "vitest";
import { MAX_TITLE, titleIn } from "./page-titles.mjs";

describe("titleIn", () => {
  it("returns null when the page has no title", () => {
    expect(titleIn("<head></head>")).toBeNull();
  });

  it("decodes entities and counts characters, not bytes or entity text", () => {
    const t = titleIn("<title>A &amp; B · C&#38;D</title>");
    expect(t).toEqual({ text: "A & B · C&D", length: 11 });
  });

  it("collapses whitespace and reads only the first title", () => {
    const t = titleIn("<title>\n  One\n  two </title><svg><title>Other</title></svg>");
    expect(t).toEqual({ text: "One two", length: 7 });
  });

  it("allows 60 characters and not 61", () => {
    expect(MAX_TITLE).toBe(60);
    expect(titleIn(`<title>${"x".repeat(60)}</title>`).length).toBeLessThanOrEqual(MAX_TITLE);
    expect(titleIn(`<title>${"x".repeat(61)}</title>`).length).toBeGreaterThan(MAX_TITLE);
  });
});
