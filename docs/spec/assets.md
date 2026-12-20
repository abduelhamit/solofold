# Assets

## Purpose

How images, SVGs, fonts and data get inside the Page. The build's inline step converts every asset Vite emits by its type and replaces each reference with a data URI.

## Interface

- **Inputs:** files imported from TS or referenced by CSS `url()`, in plain CSS and CSS Modules alike:
  - rasters: PNG, JPEG, GIF, BMP, AVIF, WebP
  - SVG
  - fonts: TTF, OTF, WOFF, WOFF2
  - JSON
- **Asset queries**, on TS imports and in CSS `url()`:
  - `?w=<px>`: caps the width.
  - `?h=<px>`: caps the height.
  - `?lossless`: lossless encoding.
  - Combinable, e.g. `./hero.png?w=800&h=600`. Rasters only.
- **Vite's own queries,** which keep their Vite meaning: `?inline`, `?raw`, `?url`.
- **`page.tsx`:** `export const fontRanges = 'U+0400-04FF, …'`, in `unicode-range` syntax.
- **Files:**
  - `.solofold/cache/`: converted assets, keyed by content hash and settings.
  - `.solofold/types/`: one ambient declaration per distinct asset query ([build.md](build.md)).
- **Docs:** `assets.md` in the bundled docs ([companion.md](companion.md)).

## Behavior

### Where conversion runs

- The build runs Vite with `assetsInlineLimit: 0`. Vite 8 then emits JS asset imports and CSS `url()` references as assets with their original file names. CSS `url()` never reaches the plugin `resolveId` and `load` hooks, so the inline step ([build.md](build.md)) is the one place that sees every asset.
- Each reference keeps its query as a URL postfix, and the inline step reads the per-reference options from it.
- All variants of one file are one emitted asset. Each distinct query on a file is its own variant, encoded once however often it's referenced.
- Converted results are cached in `.solofold/cache/`, keyed by content hash and settings.

### Raster images

- **Format,** chosen by the Page's target ([build.md](build.md)):
  - AVIF, if the target supports it. AVIF has been Baseline widely available since 2026-07-25.
  - Otherwise WebP at quality 75.
  - Otherwise the original.
- **AVIF encoding:** sharp, quality 50, effort 4.
- **The original ships** if the converted file isn't smaller.
- **Animated GIF** becomes animated WebP.
- **AVIF and WebP inputs** without a query pass through untouched.
- **`?w` and `?h`:** with both, the image is scaled down to fit inside the box. The aspect ratio is kept, and images are never cropped or enlarged.
- **`?lossless`:** lossless AVIF or lossless WebP, whichever is smaller. For pixel art and screenshots of text.

### Query validation and types

- An unknown query key, a non-integer `w` or `h`, or `w`, `h` or `lossless` on an SVG or a font fails the build with `sf/asset-query`, located at the import specifier ([diagnostics.md](diagnostics.md)).
- The build's generated-types step scans `src/` for asset imports with queries and writes one ambient declaration per distinct query into `.solofold/types/`, for example `declare module '*?w=800' { const src: string; export default src }`.
  - One declaration per query, because TypeScript allows one `*` per pattern (`'*?w=*'` fails with TS5061), and `'*.jpg'` doesn't match a specifier with a query.
  - An unsupported query gets no declaration, so tsc reports TS2307.

### Vite's own queries

- `?inline` ships the original bytes exactly. Vite inlines it itself, so it never reaches conversion. It's the escape hatch for files the Author already optimized.
- `?raw` is untouched.
- `?url` behaves like no query.

### SVG

- SVGO with `preset-default` and `multipass`, keeping the default `floatPrecision`.
- The result is a `mini-svg-data-uri`, never base64.

### Fonts

- **Format:** WOFF2 for every target, converted from TTF, OTF and WOFF with subset-font (wasm through harfbuzzjs, no native dependencies). Variable axes are kept.
- **Subsetting by `unicode-range` block, not by character.** The bundle text is the final JS, CSS, HTML shell and JSON.
  - An `@font-face` block whose `unicode-range` covers any character in the bundle text keeps its whole range. Glyphs outside that range are still removed.
  - Blocks that the bundle text doesn't touch are dropped.
  - A font without blocks is subset to Fontsource's `latin` range plus the characters in the bundle text.
- **`fontRanges`** guarantees ranges for every font:
  - A block that intersects them is kept whole.
  - A font without blocks gets them added.
  - Blocks the Page uses are always kept.
  - Invalid syntax fails the build with `sf/font-ranges`.
- **`src` lists:** only the first WOFF2 source of each `@font-face` is kept. This drops `.woff` fallbacks such as the ones `@fontsource/inter` adds.
- **Runtime glyphs** outside the subset, such as user input in another script, fall back per character to the next family and then to an installed font ([CSS Fonts 4 §5](https://www.w3.org/TR/css-fonts-4/#font-matching-algorithm)). The result is never an empty box.

### JSON and large data

- JSON uses Vite 8's native handling with `namedExports` on. Named imports tree-shake unused top-level keys. Values over 10 kB become `JSON.parse` strings.
- No asset is pre-compressed on its own. `client` Pages are packed whole ([build.md](build.md)). `static` Pages use their data at build and drop the JS. `hydrate` Pages ship their data plain.

### Packing

Assets get no special handling. Packing keeps the packed Page only if it's smaller in raw bytes ([build.md](build.md)), which already covers image-heavy Pages: a 19.3 KB AVIF costs 1.335× as a data URI and 1.334× after deflate-raw and base64.

### Remote URLs

The build never fetches `http(s)` assets and leaves those URLs as they are. Check warns about them, and about oversized images ([check.md](check.md)).

### The `assets.md` doc

Reached through the docs index, with nothing added to the `AGENTS.md` block ([companion.md](companion.md)). It covers:

- keeping full-resolution images in `src/` and sizing them with `?w=` and `?h=`;
- `?lossless` and `?inline`;
- preferring an animated AVIF the Author encodes with `avifenc` when it's available, since AVIF passes through untouched;
- named imports for large JSON;
- keeping a system fallback in `font-family`;
- `fontRanges` for input in other scripts;
- writing SVG in TSX, or using `lucide`, for icons that take `currentColor`.

## Diagnostics

| Code | Severity | Emitted by | When |
|---|---|---|---|
| `sf/asset-query` | error | `build` | An unknown query key, a non-integer `w` or `h`, or `w`, `h` or `lossless` on an SVG or a font. Located at the import specifier. |
| `sf/font-ranges` | error | `build` | `fontRanges` in `page.tsx` isn't valid `unicode-range` syntax. |

Check's warnings for oversized images and remote assets are listed in [check.md](check.md).

## Acceptance criteria

- **ASSET-1 (M3)** A PNG imported from TS and the same PNG referenced by a CSS Module's `url()` both end up as data URIs in the Page, with no reference to a file.
- **ASSET-2 (M3)** Under the default target, a PNG ships as AVIF. Under a target without AVIF but with WebP, it ships as WebP. Under a target with neither, it ships as the original.
- **ASSET-3 (M3)** A raster whose converted form isn't smaller than the original ships as the original.
- **ASSET-4 (M3)** An animated GIF ships as animated WebP. An AVIF or WebP input without a query ships byte-identical.
- **ASSET-5 (M3)** For a 2000×1000 PNG: `?w=800` gives 800×400, `?w=800&h=200` gives 400×200, and `?w=4000` gives 2000×1000.
- **ASSET-6 (M3)** `?lossless` gives a lossless AVIF or WebP, whichever is smaller.
- **ASSET-7 (M3)** The same file referenced with two different queries ships two variants. The same query referenced twice is encoded once.
- **ASSET-8 (M3)** A second build with an unchanged `.solofold/cache/` encodes nothing. Changing a file's bytes or a query re-encodes only the affected variants.
- **ASSET-9 (M3)** `?quality=50`, `?w=80.5`, and `?w=100` on an SVG or a font each fail the build with `sf/asset-query` located at the import specifier.
- **ASSET-10 (M3)** `import src from './a.jpg?w=800'` type-checks with `src: string`, through a declaration in `.solofold/types/`. An import with an unsupported query fails tsc with TS2307.
- **ASSET-11 (M3)** `?inline` ships the original bytes exactly, `?raw` yields the file's text, and `?url` gives the same result as no query.
- **ASSET-12 (M3)** An SVG ships optimized by SVGO as a `data:image/svg+xml,` URI that isn't base64.
- **ASSET-13 (M3)** TTF, OTF and WOFF fonts ship as WOFF2, and a variable font keeps its axes.
- **ASSET-14 (M3)** With `@fontsource/inter` and English-only text, the `latin` block ships whole and every other block is absent. Every remaining `src` lists exactly one WOFF2 source and no `.woff`.
- **ASSET-15 (M3)** With `fontRanges = 'U+0400-04FF'`, the same Page also keeps the `cyrillic` block. A font without blocks gains glyphs for that range.
- **ASSET-16 (M3)** `fontRanges = 'U+ZZZZ'` fails the build with `sf/font-ranges`.
- **ASSET-17 (M3)** A named import from a JSON file leaves its other top-level keys out of the Page.
- **ASSET-18 (M3)** An `https://` image URL in source ships unchanged, and the build makes no network request for it.
- **ASSET-19 (M3)** The bundled `assets.md` doc covers every topic listed under [The `assets.md` doc](#the-assetsmd-doc), and the docs index lists it.

## Known limits

- **Subsetting runs before prerender.** Text that exists only in the prerendered markup of a `static` or `hydrate` Page, such as `Intl` output, isn't scanned. Block-level subsetting covers it whenever the UI text uses the same blocks.
- **Block-level subsetting costs bytes:** a German Page gets all of Western Latin, 41.7 KB for Inter variable against 27.3 KB for an ASCII-only subset.
- **Animated images** ship as animated WebP, about 5× larger than animated AVIF ([Animated AVIF encoder](README.md#animated-avif-encoder) is not in v0).
- **An SVG data URI can't take `currentColor`.**
- **SVGO's `floatPrecision`** stays at the default, because a lower precision is lossy and its fidelity wasn't checked.
- **Remote assets** stay remote, so a Page that uses them isn't self-contained.
- **Query declarations** are generated per distinct query. TypeScript 7.1's import-attribute modules could replace them once 7.1 is stable, but Vite drops import attributes today.

## Decided in

- [Asset handling: images, SVG, fonts and embedded data](https://github.com/abduelhamit/solofold/issues/17)
- [Build foundation and pipeline](https://github.com/abduelhamit/solofold/issues/12): the inline step and generated types
- [Write spec: build and assets](https://github.com/abduelhamit/solofold/issues/27): the codes `sf/asset-query` and `sf/font-ranges`
