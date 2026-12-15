import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  resolve: { alias: { "solofold/jsx-runtime": new URL("./jsx/jsx-runtime.ts", import.meta.url).pathname, "solofold/jsx-dev-runtime": new URL("./jsx/jsx-runtime.ts", import.meta.url).pathname, "solofold/route": new URL("./lib/route.ts", import.meta.url).pathname } },
  oxc: { jsx: { runtime: "automatic", importSource: "solofold" } },
  css: { transformer: "lightningcss" },
  build: { cssMinify: "lightningcss" },
  plugins: [viteSingleFile()],
});
