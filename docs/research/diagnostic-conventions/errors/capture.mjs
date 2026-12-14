// Prints the structured shape of Vite 8 build errors and of a direct Lightning CSS error.
// Usage (from diag/): node errors/capture.mjs
import { build } from "vite";
import { transform } from "lightningcss";
import { readFileSync } from "node:fs";

const shape = (e) => {
  const o = {};
  for (const k of new Set([...Object.keys(e), "name", "message", "code", "plugin", "id", "loc", "frame", "pluginCode", "hook", "kind", "binding"]))
    if (e[k] !== undefined && k !== "stack" && k !== "errors") o[k] = e[k];
  return o;
};
for (const d of ["css", "import", "bare"]) {
  try {
    await build({ root: `errors/${d}`, configFile: "vite.config.ts", logLevel: "silent", build: { outDir: `../out-${d}`, emptyOutDir: true } });
  } catch (e) {
    console.log(`## vite build errors/${d}: top-level keys ${JSON.stringify(Object.keys(e))}, errors.length=${e.errors?.length}`);
    for (const inner of e.errors ?? [e]) console.log(JSON.stringify(shape(inner), null, 1));
  }
}
console.log("## lightningcss.transform direct");
try {
  transform({ filename: "App.module.css", code: readFileSync("errors/css/App.module.css"), cssModules: true });
} catch (e) {
  console.log(JSON.stringify({ name: e.name, keys: Object.keys(e), ...shape(e) }, null, 1));
}
