import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const jsx = new URL("./jsx/jsx-runtime.ts", import.meta.url).pathname;
export default defineConfig({
  resolve: {
    alias: [
      { find: "solofold/jsx-runtime", replacement: jsx },
      { find: "solofold/jsx-dev-runtime", replacement: jsx },
      // VAN_DEBUG=1 swaps in VanJS's debug build; exact match so vanjs-core/debug's own ./van.js import is untouched.
      ...(process.env.VAN_DEBUG ? [{ find: /^vanjs-core$/, replacement: "vanjs-core/debug" }] : []),
    ],
  },
  oxc: { jsx: { runtime: "automatic", importSource: "solofold" } },
  css: { transformer: "lightningcss" },
  build: { cssMinify: "lightningcss", outDir: process.env.OUT ?? "dist" },
  plugins: [viteSingleFile()],
});
