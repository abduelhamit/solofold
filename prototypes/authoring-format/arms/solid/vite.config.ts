import { defineConfig } from "vite";
import solid from "@solidjs/vite-plugin";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  css: { transformer: "lightningcss" },
  build: { cssMinify: "lightningcss" },
  plugins: [solid(), viteSingleFile()],
});
