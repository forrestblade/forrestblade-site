/**
 * Build-time Open Graph image generation.
 * Renders one static 1200x630 PNG per page into public/og using satori + resvg.
 * On-brand: cool off-white paper, viridian accent, mono eyebrow, dark console
 * chip. No network, no runtime cost. Runs from the `prebuild` npm script.
 */
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, "..", "public", "og");
mkdirSync(outDir, { recursive: true });

const fonts = [
  { name: "Switzer", file: "Switzer-Regular.ttf", weight: 400 },
  { name: "Switzer", file: "Switzer-Semibold.ttf", weight: 600 },
  { name: "Switzer", file: "Switzer-Bold.ttf", weight: 700 },
  { name: "IBM Plex Mono", file: "IBMPlexMono-Medium.ttf", weight: 500 },
]
  .filter((f) => existsSync(join(__dirname, f.file)))
  .map((f) => ({
    name: f.name,
    data: readFileSync(join(__dirname, f.file)),
    weight: f.weight,
    style: "normal",
  }));

const PAPER = "#f2f2ec";
const INK = "#0e100f";
const MUTED = "#63685f";
const ACCENT = "#0a5c4a";
const CONSOLE = "#0b0d0c";
const SIGNAL = "#43e08b";

const pages = [
  {
    slug: "default",
    eyebrow: "section_view: forrest_blade",
    title: "Marketing sites that measure themselves.",
  },
  {
    slug: "home",
    eyebrow: "section_view: the_offer",
    title: "Marketing sites that measure themselves.",
  },
  {
    slug: "services",
    eyebrow: "section_view: services",
    title: "Five pages. Two weeks. Measured from the first commit.",
  },
  {
    slug: "about",
    eyebrow: "section_view: about",
    title: "A designer who can build. A martech person who can ship.",
  },
  {
    slug: "audit",
    eyebrow: "section_view: audit",
    title: "Get a free 5-minute tracking audit.",
  },
  {
    slug: "measured",
    eyebrow: "section_view: how_this_site_is_measured",
    title: "How this site is measured. The full tracking plan.",
  },
];

const mono = fonts.some((f) => f.name === "IBM Plex Mono")
  ? "IBM Plex Mono"
  : "Switzer";

function template({ eyebrow, title }) {
  return {
    type: "div",
    props: {
      style: {
        width: "1200px",
        height: "630px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: PAPER,
        padding: "72px",
        fontFamily: "Switzer",
      },
      children: [
        {
          type: "div",
          props: {
            style: { display: "flex", alignItems: "center", gap: "16px" },
            children: [
              {
                type: "div",
                props: {
                  style: {
                    display: "flex",
                    width: "44px",
                    height: "44px",
                    borderRadius: "8px",
                    backgroundColor: CONSOLE,
                    color: SIGNAL,
                    fontFamily: mono,
                    fontSize: "22px",
                    fontWeight: 500,
                    alignItems: "center",
                    justifyContent: "center",
                  },
                  children: "fb",
                },
              },
              {
                type: "div",
                props: {
                  style: { color: INK, fontSize: "24px", fontWeight: 600 },
                  children: "Forrest Blade",
                },
              },
            ],
          },
        },
        {
          type: "div",
          props: {
            style: { display: "flex", flexDirection: "column", gap: "24px" },
            children: [
              {
                type: "div",
                props: {
                  style: {
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    fontFamily: mono,
                    fontSize: "22px",
                    color: ACCENT,
                  },
                  children: [
                    {
                      type: "div",
                      props: {
                        style: {
                          display: "flex",
                          width: "12px",
                          height: "12px",
                          borderRadius: "999px",
                          backgroundColor: SIGNAL,
                        },
                        children: "",
                      },
                    },
                    { type: "div", props: { children: eyebrow } },
                  ],
                },
              },
              {
                type: "div",
                props: {
                  style: {
                    color: INK,
                    fontSize: "64px",
                    fontWeight: 700,
                    lineHeight: 1.04,
                    letterSpacing: "-0.03em",
                    maxWidth: "1000px",
                  },
                  children: title,
                },
              },
              {
                type: "div",
                props: {
                  style: {
                    display: "flex",
                    width: "120px",
                    height: "6px",
                    borderRadius: "999px",
                    backgroundColor: SIGNAL,
                  },
                  children: "",
                },
              },
            ],
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              color: MUTED,
              fontFamily: mono,
              fontSize: "20px",
            },
            children: [
              { type: "div", props: { children: "forrestblade.com" } },
              {
                type: "div",
                props: {
                  style: { color: ACCENT },
                  children: "get a free 5-minute tracking audit",
                },
              },
            ],
          },
        },
      ],
    },
  };
}

async function render(page) {
  const svg = await satori(template(page), {
    width: 1200,
    height: 630,
    fonts,
  });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } })
    .render()
    .asPng();
  const { writeFileSync } = await import("node:fs");
  writeFileSync(join(outDir, `${page.slug}.png`), png);
  console.log(`  og: ${page.slug}.png`);
}

async function main() {
  if (fonts.length === 0) {
    console.warn("[og] No fonts found in scripts/. Skipping OG generation.");
    return;
  }
  console.log("[og] Generating Open Graph images...");
  for (const page of pages) await render(page);
  console.log("[og] Done.");
}

main().catch((err) => {
  // Do not fail the whole build if OG generation has a problem.
  console.error("[og] generation error:", err);
});
