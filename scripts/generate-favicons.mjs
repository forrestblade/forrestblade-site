/**
 * Favicon set generation from the brand symbol geometry.
 *
 * The official logo package exports the symbol on a 1024x1024 canvas where
 * the mark only occupies ~40% of the width, which renders tiny/illegible at
 * favicon sizes. This script re-renders everything from the same polygon
 * geometry, tightly cropped (the same crop the nav logo uses), so the mark
 * fills the tile:
 *
 *   public/favicon.svg          cropped vector (preferred by modern browsers)
 *   public/favicon.ico          16 + 32 + 48 PNG-compressed entries
 *   public/favicon-32.png       legacy PNG favicon
 *   public/apple-touch-icon.png 180px, opaque paper bg + breathing room
 *   public/icon-192.png         PWA/manifest size, transparent, small margin
 *   public/icon-512.png         PWA/manifest size, transparent, small margin
 *
 * Run: npm run favicons  (outputs are committed; not part of the build)
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Resvg } from "@resvg/resvg-js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const out = (f) => join(__dirname, "..", "public", f);

const ACCENT = "#0D3B1E";
const INK = "#2B2D2E";
const PAPER = "#f6f4ef";

// Artwork bounds are x 260..665, y 160..760. viewBox "152 150 620 620"
// centers the mark on a square with a hair of margin (same crop as Nav.astro).
const CROP = { x: 152, y: 150, s: 620 };

/**
 * Build the symbol SVG.
 * pad: extra margin as a fraction of the crop size (0 = full bleed).
 * bg:  background fill, or null for transparent.
 */
function symbolSvg({ pad = 0, bg = null } = {}) {
  const p = CROP.s * pad;
  const x = CROP.x - p;
  const y = CROP.y - p;
  const s = CROP.s + p * 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${s} ${s}" role="img" aria-label="Forrest Blade symbol">` +
    `<title>Forrest Blade symbol</title>` +
    (bg ? `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${bg}"/>` : "") +
    `<polygon points="260,760 260,355 585,160 585,465 445,555 445,760" fill="${ACCENT}"/>` +
    `<polygon points="445,760 445,590 665,450 665,760" fill="${INK}"/>` +
    `</svg>`
  );
}

function renderPng(svg, size) {
  const resvg = new Resvg(svg, { fitTo: { mode: "width", value: size } });
  return resvg.render().asPng();
}

/** Compose a .ico from PNG buffers (PNG-in-ICO, supported everywhere modern). */
function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(entries.length, 4);

  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + 16 * entries.length;
  entries.forEach(({ size, png }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o); // width
    dir.writeUInt8(size >= 256 ? 0 : size, o + 1); // height
    dir.writeUInt8(0, o + 2); // palette colors
    dir.writeUInt8(0, o + 3); // reserved
    dir.writeUInt16LE(1, o + 4); // color planes
    dir.writeUInt16LE(32, o + 6); // bits per pixel
    dir.writeUInt32LE(png.length, o + 8); // data size
    dir.writeUInt32LE(offset, o + 12); // data offset
    offset += png.length;
  });

  return Buffer.concat([header, dir, ...entries.map((e) => e.png)]);
}

// --- favicon.svg: full-bleed crop, transparent -----------------------------
writeFileSync(out("favicon.svg"), symbolSvg() + "\n");

// --- favicon.ico: 16/32/48, full-bleed, transparent ------------------------
const icoSvg = symbolSvg();
writeFileSync(
  out("favicon.ico"),
  buildIco(
    [16, 32, 48].map((size) => ({ size, png: renderPng(icoSvg, size) })),
  ),
);

// --- legacy PNG favicon -----------------------------------------------------
writeFileSync(out("favicon-32.png"), renderPng(icoSvg, 32));

// --- apple-touch-icon: iOS composites its own corners; needs an opaque bg
//     and a little breathing room so the mark is not edge-to-edge. ----------
writeFileSync(
  out("apple-touch-icon.png"),
  renderPng(symbolSvg({ pad: 0.12, bg: PAPER }), 180),
);

// --- PWA icons: transparent with a small margin -----------------------------
const pwaSvg = symbolSvg({ pad: 0.08 });
writeFileSync(out("icon-192.png"), renderPng(pwaSvg, 192));
writeFileSync(out("icon-512.png"), renderPng(pwaSvg, 512));

console.log(
  "favicons written: favicon.svg favicon.ico favicon-32.png apple-touch-icon.png icon-192.png icon-512.png",
);
