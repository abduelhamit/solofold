# Fact checks: asset handling

These are the facts checked and measured while resolving [Asset handling: images, SVG, fonts and embedded data](https://github.com/abduelhamit/solofold/issues/17). Scripts and test projects are in [`asset-handling/`](asset-handling/):

- **`assetfacts/`:** first round.
- **`assetfacts2/`:** second round.

Dependencies, downloads and generated binaries are not committed. Run `npm install` in each folder before rerunning anything.

**Setup:**
- **Versions:** Vite 8.4.3, Rolldown 1.4.0, sharp 0.35.6, subset-font 2.10.0 (harfbuzzjs 1.6.4), web-features 3.50.0, BCD 8.1.13, Node 24.
- **Machine:** Apple M2 Pro, macOS arm64 only. Timings are single runs.

## Vite 8 assets

- **Emitted assets.** With `build.assetsInlineLimit: 0` and `css.transformer: 'lightningcss'`, all of the following become `OutputAsset`s:
  - an asset imported in TSX;
  - a PNG and a `.woff2` referenced by `url()` in a CSS Module;
  - a PNG referenced by `url()` in plain CSS.

  Each asset has `names` and `originalFileNames` (e.g. `["src/a.png"]`). A file referenced from JS and CSS is emitted once. Test project: `assetfacts/q1/`. Inlining rules are in `shouldInline` ([asset.ts L771-801](https://github.com/vitejs/vite/blob/v8.4.3/packages/vite/src/node/plugins/asset.ts#L771-L801)):
  - `build.lib` always inlines;
  - `?inline` forces inlining;
  - `?no-inline` blocks it.
- **CSS `url()` bypasses plugin hooks.** User `resolveId`/`load` are never called for CSS `url()`. A probe plugin with `enforce: 'pre'` saw only the TSX import. Source:
  - `urlResolver` ([css.ts L446-479](https://github.com/vitejs/vite/blob/v8.4.3/packages/vite/src/node/plugins/css.ts#L446-L479)) resolves through a container that has only alias and oxc resolve ([idResolver.ts L42-75](https://github.com/vitejs/vite/blob/v8.4.3/packages/vite/src/node/idResolver.ts#L42-L75));
  - `fileToBuiltUrl` then reads the file with `fsp.readFile`.
- **Queries survive as a URL postfix in both JS and CSS.** `url(./a.png?foo)` becomes `url("/assets/a-<hash>.png?foo")` ([asset.ts L673-714](https://github.com/vitejs/vite/blob/v8.4.3/packages/vite/src/node/plugins/asset.ts#L673-L714)). `import a from './a.png?w=800'` becomes `"/assets/a-<hash>.png?w=800"`. An unknown query is still treated as an asset.
- **Variants share one asset.** `?w=400`, `?w=800`, no query, `?foo` and two CSS `url()`s of one file give one emitted asset, with 6 `names` entries. Only the URLs differ. Test project: `assetfacts2/work/q3v/`.

## JSON

- **Defaults:** `json.namedExports: true` and `json.stringify: 'auto'` ([config.ts L902-905](https://github.com/vitejs/vite/blob/v8.4.3/packages/vite/src/node/config.ts#L902-L905)). The threshold is 10,000 B ([rolldown constants.rs L5](https://github.com/rolldown/rolldown/blob/v1.4.0/crates/rolldown_plugin_utils/src/constants.rs#L5)).
- **Stringify doesn't block tree-shaking.** With `namedExports` and an object root, `stringify` is ignored ([lib.rs L47-50](https://github.com/rolldown/rolldown/blob/v1.4.0/crates/rolldown_plugin_vite_json/src/lib.rs#L47-L50)). Each top-level value over 10 kB becomes its own `/*#__PURE__*/ JSON.parse(...)`.
- **Measured** on a 49.6 kB file with two keys (`assetfacts/q3/`):

  | Import | Output | Unused key in output |
  |---|---|---|
  | `import { alpha }` | 21,482 B | no |
  | default import | 38–42 kB | yes |

## Raster images (sharp 0.35.6)

**Source:** `PNG_transparency_demonstration_1.png`, 800×600 RGBA, 224,566 B. Script: `assetfacts/scripts/q4.mjs`.

| AVIF setting | Bytes | Time |
|---|---|---|
| Default (q50, effort 4) | 19,336 | 219 ms |
| Effort 9 | 18,602 | 1.85 s |
| q60 | 25,631 | 226 ms |
| q60, effort 9 | 24,382 | 2.16 s |
| Lossless | 221,291 | 365 ms |
| Lossless, effort 9 | 210,789 | 1.7 s |

- **Platforms:** prebuilt AVIF support for macOS arm64, Linux x64 and Windows x64, per the [install docs](https://github.com/lovell/sharp/blob/v0.35.6/docs/src/content/docs/install.md) and the binaries' `versions.json` (aom 3.15.3, heif 1.23.7). Encoding was run on macOS only.
- **Animation:** sharp writes animated WebP but not animated AVIF ("AVIF image sequences are not supported"). A 3-frame GIF came out as one stacked frame.

## Animated AVIF from Node

**Packages that can't do it:**
- `@jsquash/avif` 2.1.1: single frame only.
- `@phenomen/libavif-wasm`: "Still images only".
- `@stacksjs/ts-avif`: decodes sequences only.
- `@ffmpeg/ffmpeg` 0.12 wasm: no AV1 encoder, and no Node support.
- `@ffmpeg-installer/ffmpeg`: ffmpeg 4.4 with no avif muxer.

**Packages that work, with caveats:**
- **`ffmpeg-static` 5.3.0:** GPL-3.0. Its binary says "This version of ffmpeg has nonfree parts compiled in. Therefore it is not legally redistributable."
- **`@ozymandias724/aviphy` 0.4.0:** bundles native `avifenc` (libavif 1.4.2, aom 3.14.1, BSD-2).
  - 61 MB installed. It nests sharp 0.34.5, which crashes alongside 0.35.
  - Its darwin-x64 binary is really arm64, and there is no linux-arm64 build.
  - 42 downloads a week. It always encodes RGB 4:4:4.
- **`@vheemstra/avifenc-bin`:** downloads official binaries, x64 only. Not installed.

**Measured** on Wikimedia "Rotating earth (large).gif": 400×400, 44 frames. Script: `assetfacts2/work/q1.mjs`. SSIM is against the GIF in yuv420p.

| Output | Bytes | Time | SSIM |
|---|---|---|---|
| Original GIF | 1,001,718 | – | – |
| sharp animated WebP, default | 243,732 | 306 ms | 0.983 |
| sharp animated WebP, effort 6 | 231,840 | 16.0 s | 0.983 |
| `avifenc` on 4:2:0 y4m, `-q 50 -s 6` | 49,012 | 1.55 s | 0.982 |
| ffmpeg libsvtav1 AVIF, crf 35 | 66,917 | 1.46 s | 0.982 |
| AV1 MP4, crf 35 | 66,764 | 1.47 s | 0.982 |
| H.264 MP4, crf 28 | 76,744 | 74 ms | 0.980 |

**Browser support:** `web-features` `avif` includes `mediatypes.image.avif.animation`, Baseline widely available since 2026-07-25. Support starts in Chrome 85, Edge 121, Firefox 113 and Safari 16.1.

**Not legal review:** the license and nonfree findings come from build strings and package metadata.

## Packing an asset

Script: `assetfacts/scripts/q4.mjs`. Measured on the asset alone; a whole Page may differ slightly.

| Form | Bytes | vs. the 19,336 B AVIF |
|---|---|---|
| Base64 data URI | 25,807 | 1.335× |
| Data URI, deflate-raw level 9, then base64 | 25,800 | 1.334× |

## TypeScript and import queries

Tested in `assetfacts2/work/ts/` with TS 5.9.3, 7.0.2, 7.1.1-rc and the tsgo preview.

- **`vite/client` declares suffix patterns:** `'*?raw'`, `'*?url'`, `'*?inline'`, `'*?no-inline'` and so on.
- **What fails:**
  - `declare module '*.jpg'` doesn't match `./hero.jpg?w=800` (TS2307).
  - `'*?w=*'` and `'*.jpg?w=*'` are invalid (TS5061, at most one `*`).
  - `'./*'` is invalid (TS2436).
- **What works:**
  - `'*?w=800'` works for that exact value only.
  - `declare module '*'` types the import, but also accepts typos.
- **vite-imagetools** has no TypeScript fix ([#160](https://github.com/JonasKruckenberg/imagetools/issues/160)).
- **TS 7.1 import-attribute modules** ([TS#63931](https://github.com/microsoft/TypeScript/pull/63931)): `declare module '*' with { as: "img" }` matches `with { as: "img", w: "800" }` in 7.1.1-rc. It's a parse error in 5.9 and 7.0, and Vite drops import attributes ([imagetools#976](https://github.com/JonasKruckenberg/imagetools/issues/976)).

## Fonts (subset-font 2.10.0)

- **In-process:** subset-font runs in-process through harfbuzzjs wasm and fontverter, with no install scripts.
- **Variable fonts:** a variable WOFF2 in gives a WOFF2 out, with `fvar`/`gvar` kept.
- **Fontsource 5.3.2:** 7 `@font-face` blocks per font: cyrillic-ext, cyrillic, greek-ext, greek, vietnamese, latin-ext, latin.
  - `@fontsource-variable/inter` is WOFF2 only.
  - `@fontsource/inter` also references 7 `.woff` fallbacks.

**WOFF2 bytes by character set.** Scripts: `assetfacts/scripts/q6.mjs`, `q4-fonts-subset.mjs` and `q4-calib.mjs`, and `assetfacts2/work/q4.mjs`.

| Character set | Inter variable latin (48,368) | Inter 400 latin (23,664) |
|---|---|---|
| Printable ASCII | 27,284 | 11,936 |
| ASCII + "Grüße — café" | 28,064 | – |
| U+20–FF | 36,060 | 16,040 |
| Fontsource `latin` range | 41,692 | 19,252 |

- **Latin-ext roughly doubles the size.** Measured on Google Fonts' `Inter[opsz,wght].ttf` with opsz pinned to 14: `latin` gives 68,052 and `latin` ∪ `latin-ext` gives 135,108. That file keeps more layout-closure glyphs than Fontsource's, so it isn't like-for-like.
- **Fallback is per character.** [CSS Fonts 4 §5](https://www.w3.org/TR/css-fonts-4/#font-matching-algorithm) runs font matching "for each character". A missing glyph goes to the next family, then to installed font fallback.

## Browser support (web-features 3.50.0)

| Feature | Baseline widely available since |
|---|---|
| `avif` (including animation) | 2026-07-25 |
| `webp` | 2023-03-16 |
| WOFF2 (`css.at-rules.font-face.WOFF_2`) | 2019-03-20 |
| `font-display` | 2022-07-15 |

## Not checked

- SVGO and `mini-svg-data-uri` (sizes are in [single-file-build](https://github.com/abduelhamit/solofold/blob/research/single-file-build/docs/research/single-file-build.md)).
- Encoding on Linux and Windows.
- The visual quality of still AVIF at q50.
- `@vheemstra/avifenc-bin`.
