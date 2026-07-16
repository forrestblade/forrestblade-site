// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

// Canonical production origin. Used for canonical URLs, sitemap, and OG.
const SITE = "https://forrestblade.com";

// https://astro.build/config
export default defineConfig({
  site: SITE,
  output: "static",
  trailingSlash: "never",
  // The sitemap is a first-class route: src/pages/sitemap.xml.ts renders
  // it at build time, so /sitemap.xml always exists in the output.
  integrations: [],
  vite: {
    plugins: [tailwindcss()],
  },
  build: {
    // Emit flat files (/page.html) instead of directories (/page/index.html).
    // With trailingSlash:"never", this makes Cloudflare Pages serve the exact
    // canonical URL (no trailing slash) as a 200 instead of 308-redirecting
    // /page -> /page/. Without it, the sitemap/canonical URL always redirects
    // and Search Console reports "Redirect error" (page not indexed).
    format: "file",
    inlineStylesheets: "auto",
  },
});
