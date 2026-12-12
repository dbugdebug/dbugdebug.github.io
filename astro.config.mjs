import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://dbugdebug.github.io",
  output: "static",
  trailingSlash: "always",
  integrations: [sitemap()],
});