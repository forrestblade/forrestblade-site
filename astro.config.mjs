// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

// Canonical production origin. Used for canonical URLs, sitemap, and OG.
const SITE = "https://forrestblade.com";

// https://astro.build/config
export default defineConfig({
  site: SITE,
  output: "static",
  trailingSlash: "never",
  integrations: [
    sitemap({
      // Noindex pages stay out of the sitemap: /thanks (conversion
      // confirmation) and /404. Everything else ships.
      filter: (page) => !/\/(thanks|404)\/?$/.test(new URL(page).pathname + "/"),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
  build: {
    inlineStylesheets: "auto",
  },
});
