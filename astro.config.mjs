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
    inlineStylesheets: "auto",
  },
});
