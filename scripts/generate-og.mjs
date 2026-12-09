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

const PAPER = "#f6f4ef";
const INK = "#2b2d2e";
const MUTED = "#5f6259";
const ACCENT = "#0d3b1e";
const CONSOLE = "#1c1e1d";
const SIGNAL = "#89b66b";

// Brand symbol as an inline SVG data URI, tightly cropped to the artwork.
const SYMBOL_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="152 150 620 620">` +
  `<polygon points="260,760 260,355 585,160 585,465 445,555 445,760" fill="${ACCENT}"/>` +
  `<polygon points="445,760 445,590 665,450 665,760" fill="${INK}"/></svg>`;
const SYMBOL_URI = `data:image/svg+xml;utf8,${encodeURIComponent(SYMBOL_SVG)}`;

const pages = [
  {
    slug: "default",
    eyebrow: "section_view: forrest_blade",
    title: "I sell data lists, build websites, and run tracking and ads.",
  },
  {
    slug: "home",
    eyebrow: "section_view: forrest_blade",
    title: "I sell data lists, build websites, and run tracking and ads.",
  },
  {
    slug: "websites",
    eyebrow: "section_view: the_offer",
    title: "A website that works, and proves it.",
  },
  {
    slug: "services",
    eyebrow: "section_view: services",
    title: "Everything that comes with a website build.",
  },
  {
    slug: "proof",
    eyebrow: "section_view: proof",
    title: "The work, with numbers you can check.",
  },
  {
    slug: "about",
    eyebrow: "section_view: about",
    title: "A designer who can build, and handle the tech.",
  },
  {
    slug: "audit",
    eyebrow: "section_view: audit",
    title: "Get a free 5-minute website check.",
  },
  {
    slug: "measured",
    eyebrow: "section_view: how_this_site_is_measured",
    title: "Exactly what this site measures. Nothing hidden.",
  },
  {
    slug: "marketing",
    eyebrow: "section_view: marketing",
    title: "Marketing you can check the math on.",
  },
  {
    slug: "web-design-mckinney",
    eyebrow: "section_view: web_design_mckinney",
    title: "A web designer in McKinney who shows you the numbers.",
  },
  {
    slug: "web-design-frisco",
    eyebrow: "section_view: web_design_frisco",
    title: "Web design in Frisco, with proof it's working.",
  },
  {
    slug: "web-design-plano",
    eyebrow: "section_view: web_design_plano",
    title: "Web design in Plano that answers to the numbers.",
  },
  {
    slug: "web-design-allen",
    eyebrow: "section_view: web_design_allen",
    title: "Web design for Allen's shops and service businesses.",
  },
  {
    slug: "web-design-dfw",
    eyebrow: "section_view: web_design_dfw",
    title: "Web design across DFW, run from McKinney.",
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
                type: "img",
                props: {
                  width: 50,
                  height: 50,
                  src: SYMBOL_URI,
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
                  children: "get a free 5-minute website check",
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
