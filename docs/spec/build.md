# Build

## Purpose

`solofold build` turns a Project's source into one self-contained `dist/page.html`. It runs Vite 8 (Rolldown, Oxc, Lightning CSS) with Solofold-owned plugins for CSS Modules, inlining, prerendering and packing. The Author never configures any of it.

## Interface

- **Command:** `solofold build`, with no flags. There is no dev server and no watch mode. [check.md](check.md) runs the same build before it tests the Page.
- **Inputs:**
  - `src/page.tsx`, whose default export is the Page's root component ([authoring.md](authoring.md)). The build reads these exports from it:
    - `render`: `"client"` (default), `"static"` or `"hydrate"` ([authoring.md](authoring.md)).
    - `pack`: `export const pack = false` turns off packing for a `client` Page.
    - `fontRanges` ([assets.md](assets.md)).
  - `index.html`: the HTML shell, editable by the Author.
  - The `browserslist` field in `package.json`, defaulting to `baseline widely available`.
  - `tsconfig.json`, which extends `solofold/tsconfig`.
- **No bundler config.** Solofold reads no Vite config or plugin list from the Project. Flexibility comes from npm imports and Vite's native `?worker&inline`, `?raw` and `?url` imports.
- **Output:** exactly one file, `dist/page.html`.
- **Working files** in the gitignored `.solofold/`:
  - `.solofold/types/`: generated declarations for CSS Modules ([styling.md](styling.md)) and asset queries ([assets.md](assets.md)). `solofold/tsconfig` wires them up with `"rootDirs": ["${configDir}", "${configDir}/.solofold/types"]`.
  - `.solofold/cache/`: converted assets ([assets.md](assets.md)).
  - `.solofold/page.js.map`: the external source map.
  - `.solofold/build/report.md`: the full report ([diagnostics.md](diagnostics.md)).
- **Exit codes:**
  - **0:** the Page was written. Warnings may have been printed.
  - **1:** at least one error. `dist/page.html` isn't written.
  - **2:** the build itself crashed. Stderr carries only `build: CRASH <reason>. No Page was written. Rerun <build command>; if it crashes again, stop and report this output.`, spelled for the Project's package manager like check's crash line ([diagnostics.md](diagnostics.md)).

## Behavior

### Pipeline

1. **Target.** Resolve `browserslist` once. The result becomes Lightning CSS targets (through `browserslistToTargets`) and an esbuild-style engine list for Oxc and Rolldown, through a small mapping that Solofold owns. Vite's frozen `baseline-widely-available` target isn't used. The build lowers syntax only and adds no polyfills.
2. **Generated types.** Write into `.solofold/types/`:
   - one `.d.ts` per `*.module.css`, with one export per class ([styling.md](styling.md));
   - one ambient declaration per distinct asset query in `src/` ([assets.md](assets.md)).
3. **Type-check and bundle, in parallel.**
   - **Type-check:** `tsc --noEmit` (TypeScript 7). The strict flags (at least `--strict` and `--noUncheckedIndexedAccess`) are forced on the command line, so the Project's tsconfig can't loosen them. Any type error fails the build, and no Page is written. Diagnostics from tsc and Vite follow [diagnostics.md](diagnostics.md).
   - **Bundle:** Oxc compiles JSX with the automatic runtime and `importSource: "solofold"`. The bundle is one chunk with dynamic imports inlined, and Vite's module-preload polyfill is off.
   - The VanJS trap detectors, including `van/static-read`, run here ([diagnostics.md](diagnostics.md)).
4. **CSS.** See [CSS](#css).
5. **Inline.** Solofold's own inliner (no `vite-plugin-singlefile`) merges the JS, the CSS and every asset into the shell. Vite runs with `assetsInlineLimit: 0`, so every asset reaches this step, which converts it ([assets.md](assets.md)).
6. **Prerender**, for `static` and `hydrate` only. See [Prerender](#prerender).
7. **Pack**, for `client` only. See [Packing](#packing).
8. **Write** `dist/page.html` and print its raw, gzip and brotli sizes as one info line.

The same run also refreshes the managed `AGENTS.md` block ([companion.md](companion.md)), prints the upgrade notice when the block's version stamp differs ([packaging.md](packaging.md)), and regenerates the Library index ([library.md](library.md)).

### HTML shell

- The Author edits `index.html`, which holds `<html lang>` and the `<head>` (title, meta, icon). Scaffolding writes `charset`, `viewport`, `lang` and `title` ([scaffolding.md](scaffolding.md)).
- The build injects the styles, the mount point, any prerendered markup and the script. The Author never writes the `<script>` tag.

### Source map

- The build always writes an external source map to `.solofold/page.js.map`, so the Page pays 0 bytes for it.
- The Page's script carries a `//# sourceURL=` comment, so stack frames stay identifiable after unpacking.
- [check.md](check.md) and prerender use the map to locate runtime errors in source.

### CSS

- **Per file:** a CSS file ships only if the tree-shaken JS graph imports it.
- **Per class:** Solofold's CSS Module plugin compiles each `*.module.css` with Lightning CSS into one named export per class. It rewrites `import s from './x.module.css'` into `import * as s from './x.module.css'`, so Rolldown tree-shakes each class export it sees used, such as `s.primary`. Any non-static access, such as `s[variant]` or `Object.values(s)`, keeps the whole namespace, without a warning. Classes missing from the module's `renderedExports` (Rolldown 1.5) go to Lightning CSS as `unusedSymbols`.
- **Per token:** on the final CSS, drop every `--name` declaration whose name appears neither in a CSS `var(--name)` nor anywhere in the output JS. Repeat until nothing changes. Any occurrence in JS counts, which keeps tokens read through `getPropertyValue` or set in inline styles.
- **Global CSS** that the Author writes is never purged by class.
- **Reset and tokens:** the build always injects the design system's reset and tokens, with no opt-out ([design-system.md](design-system.md)).
- **Layers:** every Page declares `@layer reset, tokens, ds, vendor, components, page;`. The build wraps each CSS file in a layer by its source:

  | Source | Layer |
  |---|---|
  | The design system's reset | `reset` |
  | The design system's tokens | `tokens` |
  | CSS resolved from inside `solofold/ui` | `ds` |
  | CSS imported from any other npm package | `vendor` |
  | `*.module.css` in `src/`, including copied Library components and ejected design-system components | `components` |
  | Other `.css` files in `src/`, including copied Library Themes | `page` |

  The Author never writes `@layer`. Author and Library styles beat npm CSS, which beats the design system's.

### Prerender

[ADR 0004](../adr/0004-prerender-in-headless-chromium.md) gives the reasons.

- **Browser:** chrome-headless-shell, the same binary that check uses. Prerender first runs the shared ensure-browser step: if the browser is missing from Playwright's shared cache, it downloads it there and prints one line. A `client` build never launches or downloads a browser.
- **Input:** the built `client` Page, loaded without a hash. A `hydrate` Page with several views prerenders its default view.
- **Determinism:** the browser context pins the time zone, the locale and the clock to fixed values. Storage starts empty.
- **Snapshot:** after `load`, once the DOM has gone 100 ms without changing, capped at 5 s. At the cap, the snapshot is taken as it stands. The build serializes the mount point. Network requests are not awaited.
- **Errors:** an uncaught exception or unhandled rejection during prerender fails the build with `sf/prerender-error`, located in source through the source map ([diagnostics.md](diagnostics.md)).
- **`static`:**
  - The prerendered markup ships, and the JS is dropped.
  - Requests or timers still pending at the snapshot fail the build with `sf/static-pending`, naming the request URL or the timer. Build-time data comes from imports, such as `import items from './items.json'`.
  - Prerender wraps `addEventListener` and the `window.onhashchange` and `window.onpopstate` setters. Registering a `hashchange` or `popstate` listener either way fails the build with `sf/static-routing`, because the Page's in-page routes would be dead links.
  - A bundle that includes a design-system behavior component (`Field`, `Dialog`, `Tabs`, `Toast`, `Menu`, `Tooltip`; [design-system.md](design-system.md)) fails the build with `sf/static-behavior`.
- **`hydrate`:** the prerendered markup ships with the JS. At load, VanJS replaces the prerendered tree. The UI ships twice ([Partial hydration](README.md#partial-hydration) is not in v0).

### Packing

[ADR 0003](../adr/0003-client-pages-ship-packed.md) gives the reasons.

- A `client` Page is a Packed Page by default. Its content is compressed with deflate-raw, stored as base64, and unpacked at load by a `DecompressionStream` loader of about 300–450 B.
- The build keeps the packed version only if it's smaller in raw bytes than the unpacked one.
- `export const pack = false` in `page.tsx` turns packing off.
- `static` and `hydrate` Pages are never packed, because their prerendered markup must show without JS.
- There's no windows-1252 raw-bytes variant.
- Packing is the last stage. Check tests the packed artifact as shipped, and the Author reads source, never `dist/page.html`.

### Theme copies

A file in `src/` whose provenance header names a Library Theme (`themes/`, [library.md](library.md)) is validated like `solofold contribute` validates a Theme. Each token it sets that the design system doesn't define yields `sf/unknown-token`. Other `:root` CSS may define its own custom properties freely and isn't checked.

## Diagnostics

Shape and wording follow [diagnostics.md](diagnostics.md), which also owns `sf/unresolved-import` and `van/static-read`.

| Code | Severity | When |
|---|---|---|
| `sf/prerender-error` | error | An uncaught exception or unhandled rejection during prerender. Located at its source file and line. |
| `sf/static-pending` | error | A `static` Page has requests or timers pending at the snapshot. Located at the request URL or the timer. |
| `sf/static-routing` | error | A `static` Page registers a `hashchange` or `popstate` listener. ``fix: export const render = "hydrate"``. |
| `sf/static-behavior` | error | A `static` Page's bundle includes a design-system behavior component. ``fix: export const render = "hydrate"``. |
| `sf/unknown-token` | warning | A Theme copy sets a token that the design system doesn't define. |

The asset codes `sf/asset-query` and `sf/font-ranges` are listed in [assets.md](assets.md).

## Acceptance criteria

- **BUILD-1 (M1)** `solofold build` on a fresh scaffold exits 0 and writes exactly one file to `dist/`, `page.html`. It contains no `<script src>`, no `<link rel="stylesheet">` and no other reference to a file.
- **BUILD-2 (M1)** Stdout includes the Page's raw, gzip and brotli sizes.
- **BUILD-3 (M1)** A `vite.config.ts` in the Project root has no effect on the Page.
- **BUILD-4 (M1)** A change to `<title>`, `<html lang>` or a `<meta>` in `index.html` appears in the Page. The Page's script, styles and mount point are present although `index.html` has no `<script>` tag.
- **BUILD-5 (M1)** A Project with three type errors in two files exits 1, reports all three, and leaves no `dist/page.html`.
- **BUILD-6 (M1)** Setting `"strict": false` and `"noUncheckedIndexedAccess": false` in the Project's `tsconfig.json` doesn't silence a type error that either flag causes.
- **BUILD-7 (M1)** A build with only warnings exits 0. A build that crashes exits 2, with the `build: CRASH` line on stderr and nothing else there.
- **BUILD-8 (M1)** CSS or JS syntax newer than the `browserslist` target is lowered in the Page, and syntax within the target ships as written. No target adds polyfill code.
- **BUILD-9 (M1)** A dynamic `import()` is inlined into the one script, and the Page contains no module-preload polyfill.
- **BUILD-10 (M1)** `?worker&inline`, `?raw` and `?url` imports work without any Project config.
- **BUILD-11 (M1)** After a build, `.solofold/types/` holds a `.d.ts` for each `*.module.css` in `src/`, and tsc resolves `import s from './x.module.css'` to it through `solofold/tsconfig` alone.
- **BUILD-12 (M1)** `.solofold/page.js.map` exists after each build. The Page contains no `sourceMappingURL` and carries a `//# sourceURL=` comment.
- **BUILD-13 (M1)** The Page's CSS starts with `@layer reset, tokens, ds, vendor, components, page;`. CSS from a `*.module.css` in `src/` sits in `components`, another `.css` in `src/` in `page`, and CSS imported from an npm package other than `solofold` in `vendor`.
- **BUILD-14 (M3)** A module class that no code references is absent from the Page. After `s[variant]`, every class of that module is present.
- **BUILD-15 (M3)** A custom property that no `var()` and no JS string mentions is absent from the Page, and so is one referenced only by such a property. One whose name appears only in a JS string is present.
- **BUILD-16 (M4)** A Page that imports nothing from `solofold/ui` still contains the reset and the tokens it references, in the `reset` and `tokens` layers. CSS of a `solofold/ui` component sits in `ds`.
- **BUILD-17 (M5)** A `static` Page contains the prerendered markup and no `<script>`. A `hydrate` Page contains both, and after load the DOM is the one VanJS rendered.
- **BUILD-18 (M5)** Two builds of a `static` Page that renders the current date, time zone and locale produce identical `dist/page.html` bytes.
- **BUILD-19 (M5)** In a `hydrate` Page, a DOM change 300 ms after `load` appears in the prerendered markup. A `hydrate` Page that changes its DOM every 50 ms forever builds, with the snapshot taken at 5 s.
- **BUILD-20 (M5)** A `static` Page with a `fetch` or a `setTimeout` still pending at the snapshot fails with `sf/static-pending`, naming the URL or the timer. The same `hydrate` Page builds without waiting for the request.
- **BUILD-21 (M5)** A `static` Page that calls `addEventListener("hashchange", …)` or sets `window.onpopstate` fails with `sf/static-routing` and ``fix: export const render = "hydrate"``. The same `hydrate` Page builds, and its markup shows the view for an empty hash.
- **BUILD-22 (M5)** A `static` Page that imports `Dialog` from `solofold/ui` fails with `sf/static-behavior`. One that imports only `Button` builds.
- **BUILD-23 (M5)** A component that throws during prerender fails the build with `sf/prerender-error` located at the throwing line of its `.tsx` file.
- **BUILD-24 (M5)** With chrome-headless-shell missing from Playwright's cache, building a `static` Page downloads it and prints one line about it. Building a `client` Page never launches or downloads a browser.
- **BUILD-25 (M5)** A `client` Page whose packed form is smaller in raw bytes ships packed: it contains a `DecompressionStream` loader and renders the same DOM as the unpacked build. With `export const pack = false`, or when packing isn't smaller, it ships unpacked.
- **BUILD-26 (M5)** `static` and `hydrate` Pages never contain the packing loader.
- **BUILD-27 (M6)** A Theme copy with a provenance header that sets `--brand` yields `sf/unknown-token`. A plain `.css` file setting `--brand` on `:root` yields nothing.

## Known limits

- **A Packed Page** ([ADR 0003](../adr/0003-client-pages-ship-packed.md)):
  - is 12–36% larger than a plain Page over brotli;
  - is blank without JS (a `client` Page is anyway);
  - breaks under comment-stripping sanitizers and Trusted Types;
  - costs about 8–15 ms of decoding per MB on desktop.
- **Prerender** needs chrome-headless-shell, about 200 MB, on the build machine. A Node DOM shim is the fallback if that becomes a problem.
- **A `hydrate` Page** shows its default view until load on a deep link, and persisted values only after load, because prerender runs without a hash and with empty storage.
- **Runtime-injected layers:** CSS that an npm package injects at runtime in its own `@layer` is declared after the build's layer order, so it outranks Author rules in every layer. Only unlayered Author CSS still beats it. This follows from cascade rules and wasn't tested in a real Page.
- **No bundler plugins:** an Author who needs a Vite plugin can't add one in v0.

## Decided in

- [Build foundation and pipeline](https://github.com/abduelhamit/solofold/issues/12)
- [Asset handling: images, SVG, fonts and embedded data](https://github.com/abduelhamit/solofold/issues/17): `assetsInlineLimit: 0`, asset query declarations, `fontRanges`
- [In-page routing and state persistence](https://github.com/abduelhamit/solofold/issues/20): prerender without a hash, `sf/static-routing`
- [Project scaffolding: what a fresh project contains and how the Author starts one](https://github.com/abduelhamit/solofold/issues/19): the ensure-browser step
- [Toolchain versioning and upgrades](https://github.com/abduelhamit/solofold/issues/21): `sf/unknown-token`
- [Design system: tokens and base components](https://github.com/abduelhamit/solofold/issues/16): reset and token injection, the `ds` layer, `static` Pages with behavior components
- [Check: what it runs and reports](https://github.com/abduelhamit/solofold/issues/15): the external source map
- [UI SDK: integrate it, and where](https://github.com/abduelhamit/solofold/issues/23): runtime-injected layers
- [Write spec: build and assets](https://github.com/abduelhamit/solofold/issues/27): build exit codes and the codes `sf/prerender-error`, `sf/static-pending` and `sf/static-behavior`
- [ADR 0003: Client Pages ship packed](../adr/0003-client-pages-ship-packed.md)
- [ADR 0004: Prerender in headless Chromium](../adr/0004-prerender-in-headless-chromium.md)
