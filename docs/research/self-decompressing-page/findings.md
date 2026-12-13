# Does a self-decompressing Page beat a plain Page in raw bytes?

Research for [#4](https://github.com/abduelhamit/solofold/issues/4), researched 2026-12-13. It reports facts and an estimate. The adopt-or-not decision belongs to the grilling ticket [#12](https://github.com/abduelhamit/solofold/issues/12).

## Answer

**Yes, by a wide margin for raw bytes, and it costs bytes whenever transport compression is present.** A Page whose HTML, CSS and JS ride as a raw-DEFLATE payload, plus a loader of about 300 to 450 bytes that uses `DecompressionStream`, measured as follows:

| Page (minified content) | Plain raw | Self-decompressing, base64 | Self-decompressing, windows-1252 |
| --- | ---: | ---: | ---: |
| Small: Preact 10 (11.4 KB) | 11,442 B | 6,615 B (**−42%**) | 5,261 B (**−54%**) |
| Medium: React 18 + ReactDOM (143 KB) | 142,664 B | 62,575 B (**−56%**) | 47,696 B (**−67%**) |
| Large: ECharts 5 (1.03 MB) | 1,034,180 B | 447,483 B (**−57%**) | 339,820 B (**−67%**) |

- **Embedding is what decides the gain.** Base64 costs 33% on top of the compressed bytes. Raw bytes in a windows-1252 document cost about 1%, but break if anything overrides the declared charset. Both were verified in a browser (see Constraints).
- **With transport compression, the self-decompressing Page loses.** Over brotli it is 12–36% larger than the plain Page (17–24% for medium and large JS), because DEFLATE is weaker than brotli and compressed bytes do not compress again. Over gzip it is about even (+0.5% to +2% for medium and large Pages).
- **Startup cost is small.** Decoding and inflating took 8–15 ms per MB on a desktop. End to end, a 1 MB Page was ready about 12–16 ms later than the plain one (+20–27%).
- **Break-even is under about 2 KB of content.** Any realistic Page wins in raw bytes.

## Measurement (measured, not cited)

### Method

- **Script:** [`measure.mjs`](measure.mjs) (Node 24, no dependencies).
- **Plain Page:** `<!doctype html><meta charset=utf-8><title>…</title>` followed by the asset inlined. JS goes in a `<script>`, CSS in a `<style>`, JSON in a `<script type=application/json>`, and a JPEG in an `<img>` with a base64 `data:` URL.
- **Self-decompressing Page:**
  1. The whole plain Page is compressed with `zlib.deflateRawSync` at level 9.
  2. It is embedded in an HTML comment after a `<script type=module>` loader.
  3. The loader inflates the payload with `new DecompressionStream("deflate-raw")`.
  4. It then replaces the shell with `document.write(html); document.close()`.

  HTML, CSS and JS therefore all ride in the payload. The written inline scripts run as parser-inserted scripts, so the loader needs no `eval`.
- **Two embeddings:**
  - **b64:** standard base64, decoded with `atob`, in a UTF-8 shell.
  - **cp1252:** raw bytes in a document declared `<meta charset=windows-1252>`. The HTML parser destroys only CR (newline normalization) and NUL (replaced by U+FFFD), and `>` could close the comment. CR, `>` and the escape character `\` are escaped as 2-byte sequences, and U+FFFD maps back to NUL. The loader maps the 27 code points of windows-1252 above U+00FF back to bytes 0x80–0x9F with a 32-byte lookup string. This is the same idea as SingleFile's "universal" mode and ZTML's crEnc (see Prior art).
- **Transport sizes:** gzip level 9 and brotli quality 11, as Node `zlib` produces them.
- **Assets:** official npm tarballs. `preact@10.25.4` `dist/preact.min.js`. `react@18.3.1` and `react-dom@18.3.1` UMD production builds, concatenated. `echarts@5.6.0` `dist/echarts.min.js`. `bootstrap@5.3.3` `dist/css/bootstrap.min.css`. `world-atlas@2.0.2` `countries-50m.json`. A 29 KB JPEG made from a macOS desktop-picture thumbnail.
- **Browser check:** headless Chromium 158 driven by Playwright, loading the Pages over `http://127.0.0.1` from a server that sends `Content-Type: text/html` with no charset. Playwright's MCP blocks `file:`. The check snippet is [`browser-check.js`](browser-check.js), which consolidates the inline snippets that produced the numbers below.

Reproduce with `node measure.mjs <out-dir> <assets…>`, serve `<out-dir>`, and paste `browser-check.js` into the console.

### Raw and transport bytes

| Page | Plain raw | Plain gz | Plain br | Deflate-raw payload | b64 raw | b64 gz | b64 br | cp1252 raw | cp1252 gz | cp1252 br |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| preact.min | 11,442 | 4,769 | 4,344 | 4,751 | 6,615 | 5,038 | 4,954 | 5,261 | 5,261 | 5,132 |
| react18.min | 142,664 | 46,748 | 40,224 | 46,720 | 62,575 | 47,178 | 46,983 | 47,696 | 47,645 | 47,700 |
| echarts.min | 1,034,180 | 335,385 | 271,505 | 335,402 | 447,483 | 337,069 | 335,554 | 339,820 | 339,399 | 339,825 |
| bootstrap.min (CSS) | 232,881 | 30,723 | 22,727 | 31,042 | 41,671 | 31,356 | 31,037 | 31,825 | 31,439 | 30,851 |
| countries-50m (JSON) | 756,527 | 229,203 | 205,373 | 229,575 | 306,379 | 230,642 | 229,638 | 232,717 | 232,183 | 232,722 |
| photo (JPEG) | 38,449 | 28,581 | 28,421 | 28,549 | 38,347 | 28,946 | 28,829 | 29,321 | 29,282 | 29,104 |
| Shell and loader alone | | | | 0 | 279 | | | 444 | | |

Net change against the plain Page:

| Page | b64 raw vs plain raw | cp1252 raw vs plain raw | Best self-decompressing br vs plain br |
| --- | ---: | ---: | ---: |
| preact.min | −42.2% | −54.0% | +14.0% |
| react18.min | −56.1% | −66.6% | +16.8% |
| echarts.min | −56.7% | −67.1% | +23.6% |
| bootstrap.min | −82.1% | −86.3% | +35.7% |
| countries-50m | −59.5% | −69.2% | +11.8% |
| photo | −0.3% | −23.7% | +1.4% |

Observations:

- **cp1252 escaping overhead:** about 1.1% of the payload (532 B on 46,720 B). This matches the expected 3/256 of bytes escaped.
- **Images:** a JPEG does not compress, so the whole gain is the base64 overhead disappearing. The plain Page already carries the image as base64. The cp1252 embedding carries it at about 1.01×, a 24% saving. Base64 inside the payload gains nothing, because DEFLATE recovers base64's redundancy and the outer base64 adds it back.
- **zopfli:** raw DEFLATE from `zopfli --deflate --i15` is 2.4% (preact) to 3.7% (echarts) smaller than zlib level 9.
- **Brotli:** the payload would be 9% (preact) to 19% (echarts) smaller than zlib level 9, but Chrome cannot decompress it (see Browser support).

### Startup cost (Chromium 158, desktop Mac, headless)

Median of 7 runs of the loader's decode plus `DecompressionStream` plus `Response.text()`, excluding HTML parsing:

| Page | b64 | cp1252 |
| --- | ---: | ---: |
| preact.min | 0.2 ms | 0.3 ms |
| react18.min | 2.1 ms | 1.2 ms |
| echarts.min | 15.4 ms | 7.9 ms |
| bootstrap.min | 1.4 ms | 0.8 ms |
| countries-50m | 10.1 ms | 5.1 ms |

End to end, median of 5 runs from iframe creation until the library global exists:

| Page | Plain | b64 | cp1252 |
| --- | ---: | ---: | ---: |
| react18.min | 7.8 ms | 9.6 ms | 9.7 ms |
| echarts.min | 59.6 ms | 75.9 ms | 71.2 ms |

All 18 Pages (6 assets × 3 variants) loaded and produced the same result: the global defined, 1,298 CSS rules, the TopoJSON parsed, and the image decoded at 354 px wide.

### Break-even

The loader as written costs 279 B (b64) or 444 B (cp1252), ungolfed. Golfed loaders in prior art are about 150–250 B; compeko's header is 156 B but reads its own URL.

The self-decompressing Page wins when `loader + k·r·P < P`. Here P is the plain size, r is the DEFLATE ratio and k is the embedding factor (1.333 for b64, about 1.011 for cp1252).

With r ≈ 0.42 (preact), the break-even is about 0.6 KB (b64) or 0.8 KB (cp1252). Very small inputs compress worse (r ≈ 0.5–0.6), which puts the break-even near 1–2 KB. This is estimated, not measured.

## Embedding compressed bytes in HTML

| Encoding | Overhead on compressed bytes | Charset | Source |
| --- | --- | --- | --- |
| Base64 | 33.3% | Any (7-bit safe) | Measured |
| Base122 | About 14% smaller than base64, so about 14.3% overhead | UTF-8 | [Base122 README](https://github.com/kevinAlbs/Base122). Its author does not recommend it for the web: base64 gzips better and decoding is slower. |
| Base125 (ZTML) | 14.7% | UTF-8 | [ZTML README](https://github.com/eyaler/ztml) |
| crEnc (ZTML, a yEnc variant) | 1.2% | cp1252 required | [ZTML README](https://github.com/eyaler/ztml) |
| Raw windows-1252 with a 3-byte escape set | 1.1% | windows-1252 | Measured |
| SingleFile "universal" | About 0%, plus a small sidecar recording newline bytes and a checksum | windows-1252 | [SingleFile archive format](https://github.com/gildas-lormeau/single-file-core/blob/main/doc/singlefile-archive.md), §2.1 and §4.5 |

Why windows-1252 works:

- Under the [WHATWG Encoding Standard](https://encoding.spec.whatwg.org/), each of the 256 byte values decodes to a distinct code point and none decodes to U+FFFD. 229 of the 256 map to themselves.
- The bootstrap can therefore rebuild the bytes from parsed text without reading its own file.
- UTF-8 and other multi-byte encodings fail this test, because invalid sequences collapse to U+FFFD.
- `x-user-defined` cannot be used: HTML's encoding selection replaces it with windows-1252.

All of this is from the SingleFile format, §2.1. Parser behavior used:

- CR and CR LF are normalized to LF ([HTML, preprocessing the input stream](https://html.spec.whatwg.org/multipage/parsing.html#preprocessing-the-input-stream)).
- NUL in a comment becomes U+FFFD ([HTML, comment state](https://html.spec.whatwg.org/multipage/parsing.html#comment-state)).

## Browser support

- **The API:** `CompressionStream` and `DecompressionStream` are Baseline widely available. Baseline low was 2023-05-09 and Baseline high was 2025-11-09, with Chrome 80, Firefox 113 and Safari 16.4 ([web-features `compression-streams`](https://github.com/web-platform-dx/web-features/blob/main/features/compression-streams.yml.dist)).
- **No secure context needed:** the interfaces are `[Exposed=*]` without `[SecureContext]` ([Compression Standard](https://compression.spec.whatwg.org/)), so they work on `file:` and plain `http:`.
- **Formats, from [MDN browser-compat-data `api/DecompressionStream.json`](https://github.com/mdn/browser-compat-data/blob/main/api/DecompressionStream.json), fetched 2026-12-13:**

  | Format | Chrome | Firefox | Safari |
  | --- | --- | --- | --- |
  | `gzip`, `deflate` | 80 | 113 | 16.4 |
  | `deflate-raw` | 103 | 113 | 16.4 |
  | `brotli` | Not supported | 147 | 18.4 |
  | `zstd` | Not supported | 138, behind a flag | Not supported |

  Brotli is in the spec's `CompressionFormat` enum (last updated 19 October 2026), but Chrome does not ship it. I found no blink-dev intent to ship.
- **For an evergreen target, only `deflate-raw`, `deflate` and `gzip` are usable.** `deflate-raw` saves the 6-byte zlib wrapper or the 18-byte gzip wrapper.

## Prior art

- **PNG bootstrap.** JS is stored as PNG pixel data and read back through a canvas.
  - [pnginator](https://gist.github.com/gasman/2560551) (Gasman, 2012) and JsExe established it, based on an idea by Daeken.
  - [SizeCoding.org](http://www.sizecoding.org/wiki/JavaScript) puts the bootstrap overhead at about 160 B.
  - This approach predates `DecompressionStream`, and it is obsolete for Solofold's purposes.
- **[fetchcrunch](https://github.com/subzey/fetchcrunch) and [compeko](https://gist.github.com/0b5vr/09ee96ca2efbe5bf9d64dad7220e923b).** Each is an HTML header followed by appended raw DEFLATE bytes.
  - The header fetches its own URL, slices off the header, inflates with `DecompressionStream("deflate-raw")` and `eval`s the result.
  - compeko's header is 156 B: ``<svg onload="fetch`#`…">``.
  - **Neither works from `file:`**, because the Page cannot read its own bytes there. SingleFile's format doc says this "varies by browser and configuration" (§2). compeko also needs `eval`.
- **[Roadroller](https://github.com/lifthrasiir/roadroller).** A context-mixing JS packer for js13k: "should be further compressed with ZIP, gzip or PNG bootstrap".
  - Its raw-only mode is commented out in the README as "*bad* for the compression … the last resort where you can't even use the PNG-based self extraction".
  - Defaults target about 1 s of decode latency for 30 KB of input, and up to 150 MB of memory.
  - Not suited to Pages in the 100 KB to 1 MB range.
- **[js13k rules](https://js13kgames.com/2025/rules).** The 13,312-byte limit applies to the ZIP, so js13k techniques optimize for outer DEFLATE, not raw HTML.
- **[ZTML](https://github.com/eyaler/ztml).** The closest match to this question: stand-alone HTML with inline self-extracting compressed text.
  - It reports files at 25–40% of the original, including a 1–1.5 KB decoder, using BWT, MTF and Huffman before PNG/DEFLATE.
  - It introduced crEnc (cp1252, 1.2% overhead) and Base125 (UTF-8, 14.7%).
  - It is tuned for text. The README warns that files over a few MB may fail on iOS Safari because of the canvas area limit, which applies to its PNG path.
- **[SingleFile](https://github.com/gildas-lormeau/SingleFile) "self-extracting ZIP (universal)".** A production-scale precedent for raw bytes in a windows-1252 HTML file, recovered from parsed text, that works from `file:` "in any browser, with no setting and no assistance".
  - Its spec documents the charset precedence pitfalls and fails safely: a checksum mismatch shows an error page.

## Constraints

- **`file:` works if the payload is in the parsed DOM.** The approach measured here (payload in a comment, read from `document.head.lastChild.data`) does no fetch, so it does not depend on the origin. Self-fetching packers such as fetchcrunch and compeko fail there. I verified this over `http:` only. The `file:` path is inferred from the loader using no network or origin-dependent API.
- **The declared charset can be overridden, and that breaks cp1252 (verified).**
  - A BOM, a user's encoding override, or a transport charset outranks `<meta charset>` ([HTML, determining the character encoding](https://html.spec.whatwg.org/multipage/parsing.html#determining-the-character-encoding); SingleFile §2.1).
  - Tested in Chromium 158 with React 18:
    - The cp1252 Page served as `text/html;charset=utf-8` did not load (`ReactDOM` undefined, `characterSet` UTF-8).
    - It also failed when a host read the file as UTF-8 and put it in `iframe.srcdoc`.
    - The base64 Page worked in both cases.
  - Many static hosts send `charset=utf-8` by default; I have not surveyed which.
  - A decoded cp1252 Page also keeps `document.characterSet === "windows-1252"` after `document.write` (verified). That affects form submission encoding and the encoding of non-ASCII query strings in relative URLs, though rarely in practice.
- **Embedding in other hosts:**
  - **Sanitizers:** anything that re-serializes or sanitizes the HTML would drop the payload comment and leave a blank Page. That includes CMS embeds, and DOMPurify-style filters that drop comments.
  - **Sandbox:** an `<iframe sandbox>` without `allow-scripts` shows nothing, where a plain Page would still render its static HTML and CSS.
  - **CSP:** `document.write` of inline scripts needs the same `'unsafe-inline'` a plain Page needs. Loaders that use `eval` or `new Function`, such as compeko, Roadroller's default and fetchcrunch, also need `'unsafe-eval'`. `DecompressionStream` itself is not governed by CSP.
  - **Trusted Types:** a host enforcing `require-trusted-types-for 'script'` blocks `document.write` with a string ([Trusted Types](https://w3c.github.io/trusted-types/dist/spec/)). Not tested.
- **Viewers without JavaScript show a blank Page.** That includes mail previews, Quick Look, link-preview bots, search crawlers and reader modes. A variant that compresses only JS and keeps static HTML outside the payload avoids this at a size cost. Not measured.
- **The Author cannot read the Page.** A packed Page cannot be grepped or diffed. Packing therefore has to be the final build step, and the check command has to inspect the unpacked Page, or the DOM after load.
- **Memory:** the compressed bytes, the decoded string and the parsed DOM coexist briefly, about 2× the content size. This is inferred, not measured.
- **Email:** an attached HTML file opens through `file:` after download, so the `file:` path applies. MIME transport base64-encodes attachments anyway, so raw bytes in the file do not survive mail transport smaller.

## Estimate for Solofold

- **Raw bytes, deflate-raw with base64 (robust):**
  - Small (about 10 KB): −40% to −45%.
  - Medium (about 100 KB): −55%.
  - Large (about 1 MB): −55% to −60%.
  - CSS-heavy: about −80%.
  - Data-heavy JSON: about −60%.
  - Already-compressed images: about 0%.
- **Raw bytes, windows-1252:** about 10–12 points better (−54% to −67% for JS, −86% for CSS, and −24% even for JPEGs). It is fragile under a transport-charset override or a UTF-8 `srcdoc`.
- **With zopfli:** about 3 points more on either.
- **Over brotli transport:** 12–36% worse than the plain Page, so a packed Page should not be served over HTTP when a plain one can be.
- **Over gzip transport:** about even.

## Unverified

- Firefox and Safari were not run. Support comes from browser-compat-data and web-features only.
- The `file:` behavior of the measured loaders was not tested in a browser, because Playwright MCP blocks `file:`.
- Mobile startup cost was not measured. Expect it to be several times the desktop numbers.
- The exact break-even for inputs under 2 KB is estimated.
- The Trusted Types and sanitizer behavior was not tested.
- Chrome's plans for `brotli` in `DecompressionStream`: none found.
