// Bundles single-import entries of @ui-sdk/* with esbuild and prints raw / gzip / brotli bytes.
// Usage: node size.mjs <dir with node_modules containing @ui-sdk/core, @ui-sdk/web, esbuild>
import { gzipSync, brotliCompressSync, constants } from "node:zlib"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { createRequire } from "node:module"

const dir = process.argv[2] ?? process.cwd()
const { build } = createRequire(join(dir, "package.json"))("esbuild")
const core = JSON.parse(readFileSync(join(dir, "node_modules/@ui-sdk/core/package.json")))
const web = JSON.parse(readFileSync(join(dir, "node_modules/@ui-sdk/web/package.json")))
const subpaths = (pkg) => Object.keys(pkg.exports).filter((k) => k !== "." && !k.includes("*") && !k.endsWith(".css") && !k.endsWith(".json"))

const entries = {
  "noop: import '@ui-sdk/core' (unused)": `import "@ui-sdk/core"`,
  "noop: import '@ui-sdk/web' (unused)": `import "@ui-sdk/web"`,
  "definePrimitive": `export { definePrimitive } from "@ui-sdk/core"`,
  "createRovingFocus": `export { createRovingFocus } from "@ui-sdk/core"`,
  "createPopup": `export { createPopup } from "@ui-sdk/core"`,
  "createSelection": `export { createSelection } from "@ui-sdk/core"`,
  "createTypeahead": `export { createTypeahead } from "@ui-sdk/core"`,
  "definePrimitive + createRovingFocus": `export { definePrimitive, createRovingFocus } from "@ui-sdk/core"`,
  "definePrimitive + createPopup": `export { definePrimitive, createPopup } from "@ui-sdk/core"`,
  ...Object.fromEntries([["tabs", "tabs"], ["menu", "menu"], ["tooltip", "tooltip"], ["popover", "popover"], ["dialog", "dialog"], ["toast", "toastRegion, createToaster, toast"], ["field", "field"]].map(([c, names]) => [`core/${c} primitive`, `export { ${names} } from "@ui-sdk/core/${c}"`])),
  ...Object.fromEntries(["tabs", "menu", "tooltip", "popover", "dialog", "toast", "field"].map((c) => [`web/${c} (custom elements)`, `import "@ui-sdk/web/${c}"`])),
  "core/tabs + renderer glue (as vanjs-tabs.mjs, no VanJS)": `import { tabs } from "@ui-sdk/core/tabs"
import { attrs, bind, subscribe, applyAttrs } from "@ui-sdk/core/renderer"
export const part = (inst, slot, props, el) => { const p = inst.part(slot, props); const sync = () => applyAttrs(el, attrs(p)); sync(); subscribe(p, sync); queueMicrotask(() => bind(p, el)); return el }
export { tabs }`,
  "web/agent createAgent + agentTools": `export { createAgent, agentTools } from "@ui-sdk/web/agent"`,
  "web: tabs+menu+tooltip+dialog+toast+field": ["tabs", "menu", "tooltip", "dialog", "toast", "field"].map((c) => `import "@ui-sdk/web/${c}"`).join("\n"),
  "web: root (export *)": `export * from "@ui-sdk/web"`,
  "web: all entries": subpaths(web).map((s) => `import "@ui-sdk/web/${s.slice(2)}"`).join("\n"),
  "core: root (export *)": `export * from "@ui-sdk/core"`,
  "core: root + all component entries": [`export * from "@ui-sdk/core"`, ...subpaths(core).filter((s) => s !== "./internal/*" && s !== "./testing" && s !== "./renderer").map((s, i) => `export * as m${i} from "@ui-sdk/core/${s.slice(2)}"`)].join("\n"),
}

const sizes = (buf) => [buf.length, gzipSync(buf, { level: 9 }).length, brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length]
const results = {}
for (const [name, contents] of Object.entries(entries)) {
  const r = await build({
    stdin: { contents, resolveDir: dir, loader: "js" },
    bundle: true, minify: true, format: "esm", target: "es2022", platform: "browser",
    write: false, metafile: true, logLevel: "silent", legalComments: "none",
    conditions: ["production"], define: { "process.env.NODE_ENV": '"production"' },
  })
  const out = r.outputFiles[0].contents
  results[name] = { sizes: sizes(Buffer.from(out)), inputs: Object.entries(Object.values(r.metafile.outputs)[0].inputs).filter(([, v]) => v.bytesInOutput > 0) }
  console.log([name, ...results[name].sizes, results[name].inputs.length].join("\t"))
}

// Shared floor: modules (and their minified bytes) common to every single-behavior bundle.
const single = ["definePrimitive + createRovingFocus", "definePrimitive + createPopup", "core/tabs primitive", "core/menu primitive", "core/tooltip primitive", "core/dialog primitive", "core/toast primitive", "core/field primitive"]
const common = single.map((n) => new Set(results[n].inputs.map(([k]) => k))).reduce((a, b) => new Set([...a].filter((x) => b.has(x))))
const floorBytes = results[single[0]].inputs.filter(([k]) => common.has(k)).reduce((s, [, v]) => s + v.bytesInOutput, 0)
console.log(`\nshared floor across ${single.length} primitive-based bundles (createSelection and createTypeahead are standalone and share nothing): ${common.size} modules, ${floorBytes} B minified (pre-compression, esbuild bytesInOutput)`)
console.log([...common].map((k) => k.replace(/.*@ui-sdk\//, "")).join("\n"))

for (const f of ["core/dist/layer.css", "core/dist/web.css"]) {
  const css = readFileSync(join(dir, "node_modules/@ui-sdk", f))
  const min = (await build({ stdin: { contents: css.toString(), loader: "css" }, minify: true, write: false, logLevel: "silent" })).outputFiles[0].contents
  console.log(["css " + f + " (minified)", ...sizes(Buffer.from(min))].join("\t"))
}

// With code splitting: what loads up front vs. chunks reached only through import(), as upstream's own `pnpm size` counts it.
for (const c of ["tabs", "menu", "tooltip", "dialog", "toast", "field"]) {
  const r = await build({
    stdin: { contents: `import "@ui-sdk/web/${c}"`, resolveDir: dir, loader: "js", sourcefile: "entry.js" },
    bundle: true, minify: true, format: "esm", target: "es2022", platform: "browser", splitting: true, outdir: "/out",
    write: false, metafile: true, logLevel: "silent", legalComments: "none", conditions: ["production"],
  })
  const base = (p) => p.split("/out/")[1]
  const outs = Object.fromEntries(Object.entries(r.metafile.outputs).map(([k, o]) => [base(k), o]))
  const upfront = new Set()
  const visit = (k) => { if (upfront.has(k)) return; upfront.add(k); outs[k].imports.filter((i) => i.kind === "import-statement").forEach((i) => visit(base(i.path))) }
  visit(Object.keys(outs).find((k) => outs[k].entryPoint))
  const sum = (pick) => r.outputFiles.filter((f) => pick(upfront.has(base(f.path)))).map((f) => sizes(Buffer.from(f.contents)))
  const total = (list) => list.reduce((a, b) => a.map((x, i) => x + b[i]), [0, 0, 0])
  console.log([`web/${c} split: up front`, ...total(sum((u) => u)), "| lazy", ...total(sum((u) => !u))].join("\t"))
}
