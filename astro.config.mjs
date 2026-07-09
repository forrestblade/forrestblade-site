// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

import cloudflare from "@astrojs/cloudflare";

// Canonical production origin. Used for canonical URLs, sitemap, and OG.
const SITE = "https://forrestblade.com";

// https://astro.build/config
export default defineConfig({
  site: SITE,
  output: "static",
  trailingSlash: "never",

  integrations: [
    sitemap({
      // /thanks is noindex; keep it out of the sitemap.
      filter: (page) => !page.includes("/thanks"),
    }),
  ],

  vite: {
    plugins: [tailwindcss()],
  },

  build: {
    inlineStylesheets: "auto",
  },

  adapter: cloudflare()
});