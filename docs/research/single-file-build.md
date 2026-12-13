# Prior art: single-file build tooling and asset inlining

Research for [#3](https://github.com/abduelhamit/solofold/issues/3). Surfaces facts for the build-foundation decision; it does not decide.

Question: what existing tooling can build a strict TypeScript source tree into one self-contained HTML file (the **Page**) with maximal tree-shaking and minification, how does each inline assets, and where are the extension points for a custom authoring format and a per-Page browser target?

Checked 2026-12-13 against the versions below. Measurements were taken on an Apple M2 Pro with Node 24.22.2 and pnpm 12.18.0. "Unverified" marks claims I did not confirm against a primary source or a measurement.

| Package | Version |
|---|---|
| esbuild | 0.28.2 |
| rolldown | 1.5.0 |
| vite | 8.4.2 |
| vite-plugin-singlefile | 2.3.4 |
| rollup | 4.71.0 (not measured) |
| bun | 1.4.5 (not installed, not measured) |
| lightningcss | 1.33.0 |
| oxc-minify / terser / @swc/core | 0.162.0 / 5.51.4 / 1.16.30 |
| svgo / mini-svg-data-uri | 4.1.0 / 1.4.4 |
| sharp / subset-font | 0.35.6 / 2.10.0 |
| purgecss | 9.1.0 |
| typescript | 7.0.2 |

## Summary

- **No mainstream bundler except Bun takes an HTML entry and emits one self-contained HTML file natively.** esbuild has no HTML entry ([evanw/esbuild#31](https://github.com/evanw/esbuild/issues/31), open). Rolldown has no HTML entry and has removed CSS bundling. Vite 8 does HTML entries but needs `vite-plugin-singlefile` to inline. Bun has `bun build --compile --target=browser`.
- **The inlining step itself is trivial.** `vite-plugin-singlefile` is about 250 lines: it sets build options, then regex-replaces `<script src>` and `<link href>` with inline tags in `generateBundle`. Owning this step costs little.
- **Bundler choice changes JS size only slightly.** On the same test app, minified JS was 15.5–16.1 KB raw across Rolldown, esbuild, Oxc, Terser and SWC. That is a spread of about 4%. Vite adds about 670 bytes of module-preload polyfill unless it is disabled.
- **Nothing type-checks.** esbuild, Rolldown/Oxc and Vite strip types per file. `tsc --noEmit` must run separately, and `isolatedModules` is required.
- **Browser targets are syntax-only everywhere. Nothing polyfills APIs.** The tools take targets in different formats: esbuild uses an engine list, Lightning CSS uses browserslist, Vite uses a frozen `baseline-widely-available` snapshot.
- **Assets dominate raw bytes, and base64 costs +33% raw.** Transport compression wins almost all of that back (raw primary vs gzip/brotli reported). SVG has a cheap non-base64 path. Binary images and fonts do not, short of custom JS decoding. Format choice and subsetting matter far more than the encoding: AVIF is 12x smaller than the source PNG, and a font subset is 6.5x smaller.
- **The two size metrics can disagree on embedded data.** Gzip+base64 JSON decoded with `DecompressionStream` is 5x smaller raw, but 2.5x *larger* under brotli.

## 1. Bundlers and single-file paths

### esbuild

- **No HTML entry.** [#31 "Use html as start point for bundling"](https://github.com/evanw/esbuild/issues/31) is still open. JS and CSS come out as separate outputs, which you then inline yourself. My inliner in the measurement was a two-line `String.replace`.
- **TypeScript:** "esbuild _does not_ do any type checking." Each file compiles in isolation, so enable `isolatedModules`. Only a short list of `tsconfig` fields is respected; "All other `tsconfig.json` fields … will be ignored." ([content types](https://esbuild.github.io/content-types/#typescript))
- **Target** "is only concerned with syntax features, not APIs. It does not automatically add polyfills." The value is an engine list such as `chrome111,firefox114,safari16.4`, not browserslist. Per-feature overrides use `supported`, which includes `inline-script` and `inline-style`; those control escaping of `</script` and `</style`. Some syntax cannot be lowered and passes through, such as RegExp named groups/lookbehind, top-level await and the `v` flag. ([api#target](https://esbuild.github.io/api/#target), [api#supported](https://esbuild.github.io/api/#supported), [content types](https://esbuild.github.io/content-types/#javascript))
- **Tree shaking** is "declaration-level dead code removal" with conservative side-effect detection. It honors `/* @__PURE__ */` and package.json `sideEffects`, and also offers `pure`, `drop` and `dropLabels`. ([api#tree-shaking](https://esbuild.github.io/api/#tree-shaking), [api#ignore-annotations](https://esbuild.github.io/api/#ignore-annotations))
- **Loaders relevant to inlining:**
  - `dataurl`: base64 for binary data, raw text for SVG.
  - `text`: a string.
  - `base64`: a base64 string.
  - `binary`: a `Uint8Array` decoded from base64.

  None of these is on by default for images. ([content types](https://esbuild.github.io/content-types/))
- **CSS:** esbuild bundles `@import` and `url()`. It lowers nesting, modern color syntax, `inset`, media ranges and similar syntax, and adds some vendor prefixes. Measured: it did **not** lower `oklch()` inside a custom property or `color-mix()` for `target=safari13`. Lightning CSS did lower the former (§2).
- **Output escaping:** output is ASCII-only by default, so non-ASCII characters become escapes. `charset: 'utf8'` keeps the raw characters, which matters for raw bytes when a Page has non-English text. ([api#charset](https://esbuild.github.io/api/#charset))
- **Metafile:** per-input `bytesInOutput`. This is useful for a size report written for an agent. ([api#metafile](https://esbuild.github.io/api/#metafile)) Measured on the test app, lodash-es contributed 15 of its ~600 files and 2,423 bytes. Tree-shaking of `import { debounce } from "lodash-es"` worked.
- **Extension point:** plugins with `onResolve` and `onLoad`. `onLoad` returns `{ contents, loader }`, so a custom format can compile to `ts`/`tsx`/`css` and hand off. Virtual modules use namespaces. ([plugins](https://esbuild.github.io/plugins/))

### Rolldown (1.5.0, stable)

- Rust bundler with a "Rollup-compatible API and esbuild feature parity". It powers Vite 8+. ([rolldown.rs](https://rolldown.rs/)) TS/JSX transform and minification use Oxc. The JSX settings come from `tsconfig`.
- **No CSS bundling.** Importing a `.css` file fails with: `[UNSUPPORTED_FEATURE] Bundling CSS is no longer supported (experimental support has been removed)` (measured). See [rolldown/rolldown#4271](https://github.com/rolldown/rolldown/issues/4271). CSS must be handled by a plugin, by Vite, or by a separate Lightning CSS pass.
- **No HTML entry** (unverified beyond the docs reference listing no HTML option).
- **Options seen in its type definitions:**
  - `moduleTypes`: `js`, `jsx`, `ts`, `tsx`, `json`, `text`, `base64`, `dataurl`, `binary`, `empty`. These mirror esbuild's loaders.
  - `transform.target` takes a string or array in esbuild style.
  - `treeshake.{moduleSideEffects, annotations, manualPureFunctions, propertyReadSideEffects}`.
  - Output `minify: boolean | 'dce-only' | MinifyOptions`.
  - `codeSplitting: false`, which replaces `inlineDynamicImports`.
- **Extension point:** Rollup-style plugin hooks (`resolveId`, `load`, `transform`). A `load` result can set `moduleType`, so a custom format can declare itself `tsx`. Hook filters are supported. (Type definitions in `rolldown/dist/shared/define-config-*.d.mts`.)

### Rollup (4.71)

Not measured. Still maintained, but Vite 8 replaced it with Rolldown (`build.rollupOptions` is now a "deprecated alias" of `rolldownOptions`, [Vite build options](https://vite.dev/config/build-options)). Rollup has no built-in TS transform or minifier and needs plugins for both. Its tree-shaking is the reference that Rolldown targets for compatibility. I did not verify whether Rolldown's tree-shaking quality equals Rollup's.

### Vite 8 (8.4.2) + vite-plugin-singlefile (2.3.4)

- **Vite build defaults** ([build options](https://vite.dev/config/build-options)):

  | Option | Default |
  |---|---|
  | `build.target` | `'baseline-widely-available'`, "a Vite special value", fixed for the major at the 2026-01-01 snapshot: chrome111, edge111, firefox114, safari16.4, ios16.4. Transpiled by Oxc. |
  | `build.minify` | `'oxc'`. `'terser'` is available; `'esbuild'` is deprecated. |
  | `build.cssMinify` | `'lightningcss'` |
  | `build.cssTarget` | defaults to `build.target` |
  | `build.assetsInlineLimit` | 4096 bytes, inlined "as base64 URLs" |
  | `build.modulePreload.polyfill` | `true` |
- **Plugin behavior** ([README](https://github.com/richardtallent/vite-plugin-singlefile), [src/index.ts](https://github.com/richardtallent/vite-plugin-singlefile/blob/main/src/index.ts)):
  - It sets `assetsInlineLimit: () => true`, `cssCodeSplit: false`, `base: "./"` and `assetsDir: ""`, and turns off code splitting: `codeSplitting: false` on Vite 8 / Rolldown, `inlineDynamicImports: true` before that.
  - In `generateBundle` it regex-replaces `<script … src>` with an inline `<script>` and `<link href>` with an inline `<style>`. It escapes `</script` and `<!--` as `\x3C`.
  - Peer deps: Vite 5.4–8.
- **Plugin limitations** (from the README):
  - Single entry only.
  - Dynamic `import()` chunks that end up not inlined may fail on `file://`.
  - No worklets and no sourcemaps.
  - The `public/` dir is not inlined.
  - SVG needs `vite-svg-loader` or inline markup.
  - It warns about a CSP `<meta>` that blocks inline code.
  - The README calls bundling everything into one file "isn't recommended for most situations".
- **Where assets end up.** All assets become data URLs inside the JS bundle, so they are JS string literals, not HTML attributes. Vite percent-encodes SVG (`data:image/svg+xml,%3csvg%20xmlns='…'`), measured.
- **Module loader.** Output keeps `<script type="module" crossorigin>` plus the module-preload polyfill IIFE, which is about 670 bytes raw (measured). `removeViteModuleLoader: true` plus `modulePreload: { polyfill: false }` removes it.
- **Extension points:**
  - Full Rolldown plugin API plus Vite hooks: `transformIndexHtml`, `config`, `configResolved`.
  - Single-file-component precedent: Vue SFC and Svelte compile through exactly this path, via `@vitejs/plugin-vue` and `@sveltejs/vite-plugin-svelte` (not re-checked here).

### Bun (1.4.5) standalone HTML

Not installed, so not measured. ([docs: standalone HTML](https://bun.com/docs/bundler/standalone-html), [HTML bundling](https://bun.com/docs/bundler/html-static))

- `bun build --compile --target=browser ./index.html` produces "a single self-contained `.html` file". The JS API equivalent is `compile: true, target: "browser"`.
- Inlining:
  - JS goes into an inline `<script type="module">` before `</body>`.
  - CSS, including `@import` chains and CSS imported from JS, goes into a `<style>` in `<head>`.
  - Local assets (images, fonts, WASM, SVG, media) become base64 `data:` URIs, "33% overhead vs the raw binary". SVG is base64 too.
  - External URLs are left untouched.
- `--splitting` cannot be combined with this mode. Several HTML entries produce one standalone file each.
- **Extension point:** esbuild-like plugins (`onLoad`, `onResolve`).
- Not documented on those pages: dynamic imports, workers, and a browser-target option. **Unverified:** how Bun's `target` relates to browser versions. Bun takes no browserslist or engine-list target in this mode as far as the docs show.
- Caveat for Solofold: the toolchain is Node with pnpm, so Bun would be an extra runtime.

### Parcel (2.16)

Not measured. Parcel takes HTML entries natively and has `bundle-text:` and `data-url:` import schemes. "If the file is in a binary format, it will be encoded as base 64, otherwise as a URI." ([bundle inlining](https://parceljs.org/features/bundle-inlining/)) **Unverified:** I found no documented one-switch mode that inlines everything into one HTML file. The last `@parcel/core` publish was 2026-02.

### Measured: same app through each tool

The test app is strict TSX: Preact plus `preact/hooks`, `debounce` from `lodash-es`, one CSS file with nesting, `oklch` and `color-mix`, and one 220-byte SVG. `tsc --noEmit` (TypeScript 7.0.2) passes. Targets are chrome111/edge111/firefox114/safari16.4. Sizes are bytes; gzip at level 9, brotli at quality 11.

| Build | raw | gzip | brotli |
|---|---:|---:|---:|
| esbuild JS (minify, esm) | 16,115 | 6,874 | 6,254 |
| esbuild Page (JS+CSS hand-inlined into HTML) | 16,586 | 7,172 | 6,452 |
| Rolldown JS (Oxc minify, CSS stubbed as `empty`) | 15,821 | 6,667 | 6,084 |
| Vite 8 + singlefile Page (defaults) | 17,141 | 7,371 | 6,626 |
| Vite 8 + singlefile Page (no preload polyfill, `removeViteModuleLoader`) | 16,471 | 7,059 | 6,360 |

Minifiers on the identical unminified Rolldown bundle (31,310 raw):

| Minifier | raw | gzip | brotli |
|---|---:|---:|---:|
| oxc-minify | 15,758 | 6,650 | 6,071 |
| esbuild | 15,890 | 6,775 | 6,164 |
| terser (defaults) | 15,739 | 6,583 | 5,993 |
| terser (`passes: 3, ecma: 2020`) | 15,577 | 6,520 | 5,942 |
| swc minify | 15,457 | 6,500 | 5,929 |

The spread across minifiers is about 3%. Preact itself accounts for about 10.7 KB of the bundle. This is one small app, so the numbers do not generalize to large dependency graphs.

## 2. CSS processing

- **Lightning CSS** ([transpilation](https://lightningcss.dev/transpilation.html)):
  - It transpiles nothing until `targets` is set. Targets come from browserslist via `browserslistToTargets`.
  - It lowers nesting, color functions (`oklch`/`lab`/`color()` get fallbacks), `color-mix()` and relative colors (static values only), `light-dark()`, `:is()`/`:not()`, logical properties and media ranges.
  - It adds needed vendor prefixes and removes unneeded ones. `include` and `exclude` feature flags override the targets.
  - The API also has `unusedSymbols` (class, id and keyframe names to drop), `visitor` (an AST visitor in JS) and `customAtRules` (in `lightningcss/node/index.d.ts`). These are extension points for a custom format or a design-token pipeline.
  - Measured on the test CSS: with `color-scheme: light dark` and the chrome111 targets, Lightning CSS adds `--lightningcss-light`/`--lightningcss-dark` scaffolding for `light-dark()` support. Its output was 440 bytes against esbuild's 296. That scaffolding would drop with a target where `light-dark()` is supported. `light-dark()` became Baseline widely available on 2026-11-13 per `web-features`.
  - It did not lower `color-mix()` that contains `var()`, which cannot be resolved statically.
- **Unused CSS.** No bundler removes unused rules: `.unused-class` survived esbuild, Lightning CSS and Vite. Options:
  - **PurgeCSS** ([docs](https://purgecss.com/)) extracts tokens from content and drops selectors it does not find. Measured: 295 → 271 bytes, removing `.unused-class`. Caveats: the CSS must be excluded from the scanned content, otherwise its own selectors count as used (measured). Class names built dynamically are not found.
  - **Lightning CSS `unusedSymbols`** needs the caller to supply the list.
  - **Atomic/on-demand CSS (Tailwind v4)** generates only the classes found in sources. `@tailwindcss/node` 4.3.5 depends on `lightningcss` 1.33.0. Not measured.

## 3. Asset inlining

Measured with the same gzip-9 / brotli-11 settings. Inputs: `Tux.svg` (Wikimedia Commons, 49,983 B), `PNG_transparency_demonstration_1.png` (Wikimedia Commons, 800×600 RGBA, 224,566 B), Inter latin-400 WOFF2 from `@fontsource/inter`, and a synthetic 2,000-row JSON.

### SVG

| Variant | raw | gzip | brotli |
|---|---:|---:|---:|
| original | 49,983 | 14,732 | 12,458 |
| SVGO `preset-default` | 35,969 | 12,346 | 10,292 |
| SVGO `multipass`, `floatPrecision: 2` | 33,936 | 11,313 | 9,502 |
| ↳ base64 data URI | 45,274 | 15,082 | 12,917 |
| ↳ `encodeURIComponent` data URI | 47,453 | 11,977 | 10,546 |
| ↳ mini-svg-data-uri | 35,719 | 11,382 | 9,584 |
| ↳ esbuild `dataurl` (raw text in a JS string) | 34,451 | 11,356 | 9,590 |

- Inline `<svg>` markup in the HTML costs exactly the optimized size (33,936), with no encoding. It also allows `currentColor` and CSS styling. It does not deduplicate if one icon is used many times; `<symbol>` + `<use>` does.
- mini-svg-data-uri: "the most compact, compressible `data:` URI that SVG-supporting browsers tolerate" ([README](https://github.com/tigt/mini-svg-data-uri)).
- SVGO's `floatPrecision` is lossy. Visual fidelity at 2 was not checked.

### Raster images

| Variant (from the 224,566 B PNG) | raw | ↳ as base64 data URI raw | ↳ base64 brotli |
|---|---:|---:|---:|
| PNG palette (sharp `palette, quality 80`) | 52,689 | 70,272 | 52,481 |
| WebP q75 | 66,278 | 88,392 | 66,092 |
| WebP lossless | 158,204 | 210,960 | 158,522 |
| AVIF q50 | 19,336 | 25,804 | 19,309 |
| AVIF q50, effort 9 | 18,602 | 24,824 | 18,575 |

- **Base64 cost.** It is +33% raw (4/3, RFC 4648), and gzip/brotli recover almost all of it. Already-compressed formats do not compress further.
- **Format choice dominates.** AVIF is 12x smaller than the source PNG here. Visual quality was not compared.
- **Encode time** for 800×600 on an M2 Pro: AVIF effort 9 took about 2.9 s and WebP q75 about 0.24 s. AVIF at high effort is slow enough to need caching in an agent's build loop.
- **Browser support** (from `web-features` 3.50.0): AVIF became Baseline widely available on 2026-07-25 and WebP on 2023-03-16. Both are inside the evergreen default. AVIF needs a fallback only for older per-Page targets.
- **Unverified / not measured:** denser text encodings than base64 (for example base85, or packing bytes into JS strings) decoded in JS to a `Blob` URL. They cannot be used directly in `<img src>` or CSS `url()`, and they cost decode code and time.

### Fonts

| Variant | raw | ↳ base64 data URI raw |
|---|---:|---:|
| Inter latin-400 WOFF2 (Fontsource) | 23,664 | – |
| subset to printable ASCII → WOFF2 | 11,936 | 15,939 |
| subset to the glyphs of "Clicked 0123456789 times" → WOFF2 | 3,652 | 4,895 |

- **Tools:**
  - `subset-font`: in-process WASM HarfBuzz via `harfbuzzjs`, SFNT/WOFF/WOFF2 in and out, can pin or reduce variable-font axes ([README](https://github.com/papandreou/subset-font)).
  - `glyphhanger` 7.3.0 and fonttools `pyftsubset` are alternatives. They need Python/fonttools (not checked here).
- **Subsetting needs the set of characters the Page can render.** For a static Page that is computable from source plus data. Runtime-generated or user-entered text breaks it. Not measured: a fallback to system fonts (`system-ui`, zero bytes) as the default.

### Data

| Variant (2,000-row JSON) | raw | gzip | brotli |
|---|---:|---:|---:|
| JSON string | 117,839 | 17,301 | 5,981 |
| gzip → base64, decoded at runtime with `DecompressionStream` | 23,068 | 15,603 | 14,828 |

- **The two metrics disagree.** Pre-compressing cuts raw bytes 5x but makes the brotli-served Page 2.5x larger, because brotli cannot see through the gzip+base64 layer. `DecompressionStream` (Compression Streams) became Baseline widely available on 2025-11-09 per `web-features`.
- Smaller data can stay JSON in a `<script type="application/json">` block or a JS literal. With esbuild's `json` loader, named imports of top-level keys let it "remove unused parts of the JSON file" ([content types](https://esbuild.github.io/content-types/#json)). Not checked for Rolldown.

## 4. Browser-target setting

| Tool | Target format | What it does |
|---|---|---|
| esbuild | engine list (`chrome111,safari16.4`, `es2022`) plus a per-feature `supported` map | syntax lowering only, no polyfills; errors on syntax it cannot lower to the target |
| Rolldown / Oxc | esbuild-style strings (`transform.target`) | syntax lowering via the Oxc transformer |
| Vite 8 | esbuild-style, or `'baseline-widely-available'` frozen per major (chrome111/firefox114/safari16.4 for v8) | Oxc for JS. `cssTarget` feeds Lightning CSS. |
| Lightning CSS | browserslist → `browserslistToTargets`, plus `include`/`exclude` feature flags | CSS lowering, prefixing, prefix removal |
| Bun standalone | unverified | – |
| browserslist 4.29.6 | `baseline widely available` query | today resolves to chrome/edge ≥125, firefox ≥127, safari/iOS ≥17.5 (measured 2026-12-13). Newer than Vite 8's frozen snapshot. |

- A per-Page target therefore has to be translated into at least two formats: browserslist for CSS and an engine list for JS. Packages exist for that translation (`browserslist-to-esbuild`, not checked).
- API support (as opposed to syntax) needs a separate check. No bundler will flag `Popover` (Baseline newly available only, per `web-features`) for an older target. The `web-features` dataset can answer it.

## 5. Extension points for a custom authoring format

| Layer | Hook |
|---|---|
| esbuild | plugin `onResolve` / `onLoad` → `{ contents, loader: 'tsx' \| 'ts' \| 'css' \| … }`; virtual modules via namespaces |
| Rolldown | Rollup-style `resolveId` / `load` / `transform`, returning `moduleType`; hook filters |
| Vite | everything in Rolldown plus `transformIndexHtml` (HTML-in, HTML-out). Precedent: Vue/Svelte single-file components. |
| Bun | esbuild-like plugins |
| Lightning CSS | `visitor` (AST transform from JS), `customAtRules` (parse custom at-rules), `unusedSymbols` |
| SVGO | custom plugins in `optimize(svg, { plugins })` ([svgo.dev](https://svgo.dev/docs/plugins/)) |
| Cross-bundler | `unplugin` 3.7.0 writes one plugin for esbuild/Rollup/Rolldown/Vite/webpack/Rspack (not checked in detail) |

- **Type checking.** A custom format compiled to TS must also feed `tsc`, or emit `.ts` that `tsc` can see, because no bundler type-checks. Vue's `vue-tsc` is the precedent for wrapping the type checker. Not checked here.

## 6. Neutral comparison

| | esbuild + own inliner | Rolldown + own inliner | Vite 8 + singlefile | Bun standalone |
|---|---|---|---|---|
| HTML entry | no | no | yes | yes |
| One-file output | own step (trivial) | own step (trivial) | plugin | built in |
| CSS bundling | built in | none (removed) | built in (Lightning CSS) | built in |
| TS type-check | no | no | no | no |
| JS minified size (test app) | 16,115 | 15,821 | ~16.0 K in Page | not measured |
| Asset encoding | `dataurl`: base64, SVG as raw text | `dataurl` module type | base64; SVG percent-encoded | base64 for all, SVG included |
| Target format | engine list | esbuild-style | esbuild-style / frozen Baseline | unverified |
| Runtime | Node | Node | Node | Bun |
| Plugin model | esbuild | Rollup-compatible | Rollup-compatible + HTML hooks | esbuild-like |
| Extra framework overhead | none | none | ~670 B preload polyfill (removable) | unknown |

## Not checked

- Webpack/Rspack single-file plugins (`html-inline-script-webpack-plugin` and similar).
- HTML minifiers: `html-minifier-terser` 7.2.0 (last published 2023-09), `@swc/html`, `@minify-html/node`.
- Rollup and Bun builds.
- Whether an inline `<script type="module">` runs when the Page is opened from `file://`. The browser tool here blocks `file:` URLs.
- Visual quality of the lossy SVG and image settings.
