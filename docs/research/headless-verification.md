# Headless verification tooling for agent feedback loops

Research for [#6](https://github.com/abduelhamit/solofold/issues/6). Surfaces facts for the check-design grilling; it decides nothing.

**Question.** What can load one self-contained HTML file (the **Page**) headlessly and report runtime errors, console output, a11y violations, size, layout problems and a screenshot in a form an **Author** can act on cheaply? What do install footprint and startup cost look like, given the check runs on every iteration? How do existing agent browser tools shape their output?

Status markers: **[doc]** is stated by the primary source linked. **[measured]** was run locally (setup below). **[unverified]** is neither.

## Gist

- A real headless browser costs less than expected. Playwright driving `chrome-headless-shell` loaded the test Page, captured errors and console output, ran axe-core, took an ARIA snapshot and a screenshot in about 0.5 s after launch, and finished in 0.9 to 1.9 s wall time. jsdom took 0.7 s and happy-dom 0.45 s for fewer signals. **[measured]**
- DOM emulators (jsdom, happy-dom) do no layout. Overflow, bounding boxes, screenshots and axe `color-contrast` are out of reach for them. Both also need opt-in, explicitly unsafe script execution. **[doc]** **[measured]**
- The real footprint cost is the browser binary: about 200 MB on disk for the headless shell, versus 14 MB for `playwright-core` (no dependencies) plus 3.3 MB for `axe-core`. **[measured]**
- axe-core is the de facto rule engine, and Lighthouse's accessibility category is built on it. Its JSON (`id`, `impact`, `help`, `helpUrl`, `nodes[].target`, `failureSummary`) maps directly to one line per finding. **[doc]**
- Agent tools converge on the same shape: a YAML accessibility tree with element refs (`[ref=e2]`), short Markdown sections, and bulky artifacts (snapshots, logs, screenshots) written to files and linked rather than inlined. Microsoft itself now positions a CLI with skills over MCP for coding agents because it costs fewer tokens. **[doc]**
- Nothing off the shelf reports "layout problems". In a real browser it takes custom `page.evaluate` checks (e.g., `scrollWidth > innerWidth`) or `ariaSnapshot({ boxes: true })`. **[measured]**

## Measurement setup

Apple M2 Pro, macOS 27.2.1, Node 24.22.2, pnpm 12.18.0, warm disk cache. Every package was installed into a scratch directory; nothing was installed globally. Browser binaries were already present in `~/Library/Caches/ms-playwright`.

The test Page is about 600 bytes: an inline script that logs, warns, mutates the DOM, throws inside `setTimeout`, and leaves a rejected promise unhandled. It also contains a low-contrast paragraph, an `<img>` without `alt`, an empty `<button>`, and a 3000 px wide `<div>` that overflows a 1280 px viewport.

These are single-machine numbers with 2 to 5 runs each. Read them as orders of magnitude.

### Install footprint (package plus transitive dependencies, `node_modules` size, `--ignore-scripts`)

| Package | Version | Size | Notes |
|---|---|---|---|
| `playwright-core` | 1.66.0 | 14 MB | zero dependencies, no browser download |
| `playwright` | 1.66.0 | 19 MB | adds the test runner; browsers via `npx playwright install` |
| `@axe-core/playwright` | 4.14.1 | 17 MB | pulls in `axe-core` and `playwright-core` (peer `>= 1.0.0`) |
| `axe-core` | 4.14.1 | 3.3 MB | zero dependencies; `axe.min.js` is injected into the page |
| `puppeteer-core` | 26.1.0 | 32 MB | no browser download |
| `puppeteer` | 26.1.0 | 33 MB | `postinstall` downloads Chrome for Testing and chrome-headless-shell |
| `jsdom` | 31.2.0 | 23 MB | |
| `happy-dom` | 21.0.4 | 21 MB | |
| `lighthouse` | 13.8.0 | 96 MB | plus a locally installed Chrome |

Browser binaries on disk (macOS arm64, Playwright revision 1248): `chromium_headless_shell` 203 MB, full `chromium` (Chrome for Testing) 366 MB, `firefox` 294 MB, `webkit` 299 MB. **[measured]** Puppeteer documents Chrome for Testing at "~170MB macOS, ~282MB Linux, ~280MB Windows". [pptr-install] **[doc]**

### Timings

Times are cumulative from script start (after Node import). Wall time is the whole `node` process.

| Pipeline | Launch | Page loaded | +axe | +ARIA snapshot | +screenshot | Close | Wall |
|---|---|---|---|---|---|---|---|
| Playwright 1.64.1 + headless shell (matching revision) | 140–340 ms | 310–610 ms | 440–1020 ms | 470–1060 ms | 490–1090 ms | 510 ms – 3.2 s | 0.87–1.87 s |
| Playwright 1.64.1, `channel: 'chromium'` (full Chrome for Testing, new headless) | 450–4300 ms | | | | 1.3–6.1 s | ~30 s | 31–36 s |
| Playwright 1.64.1, `channel: 'chrome'` (system Google Chrome) | 415–1320 ms | | | | 1.2–2.4 s | ~30 s | 31–33 s |
| Playwright, launch + goto + read errors, `process.exit` without `close()` | | | | | | | 0.59–1.30 s |
| jsdom 31 + axe | | 440–540 ms | 570–660 ms | n/a | n/a | | 0.69–0.70 s |
| happy-dom 21 + axe | | 220–410 ms | 320–590 ms | n/a | n/a | | 0.39–0.50 s |

All rows are **[measured]**. Observations:

- **`browser.close()` dominates and varies.** With the full Chrome builds, close took about 30 s every time on this machine. With `playwright-core` 1.66.0 driving the older (1248) headless-shell binary, close took about 10 s. Skipping `close()` and calling `process.exit()` avoids the cost. The root cause was not investigated **[unverified]**, so it may be specific to this macOS setup.
- Bare Node startup is 0.06 s. Importing jsdom or happy-dom alone costs 0.25 to 0.34 s.
- Playwright pins one browser revision per release (`playwright-core/browsers.json`: 1.64.1 uses Chromium 1248 and 1.66.0 uses 1259). Each upgrade therefore pulls another ~200 MB binary unless the toolchain pins Playwright. **[measured]** [pw-browsers]

## Real browsers

### Playwright

- **Headless shell is the default.** "Playwright ships a regular Chromium build for headed operations and a separate chromium headless shell for headless mode." `npx playwright install --only-shell` skips the full Chromium. `channel: 'chromium'` opts into "new headless" (real Chrome, "more authentic, reliable, and offers more features"). `channel: 'chrome'` or `'msedge'` drives an already-installed branded browser with no download. Browsers are cached per user (`~/Library/Caches/ms-playwright`, `~/.cache/ms-playwright`, `%USERPROFILE%\AppData\Local\ms-playwright`), and `PLAYWRIGHT_BROWSERS_PATH=0` puts them inside `node_modules`. [pw-browsers] **[doc]**
- **Errors and console.** `page.on('pageerror')` and `page.on('console')` are events. Since v1.56, `page.consoleMessages()` and `page.pageErrors()` return the buffered recent messages ("up to (currently) 200"), with a `filter: 'all' | 'since-navigation'` option added in v1.59. [pw-release] [pw-types] **[doc]** Unhandled promise rejections arrive as `pageerror` too. **[measured]**
- **ARIA snapshot.** `page.ariaSnapshot()` (v1.59) and `locator.ariaSnapshot()` return YAML of the accessibility tree. `boxes: true` (v1.60) appends `[box=x,y,width,height]`. `mode: 'ai'` adds refs (`[ref=e2]`) and iframe content. `depth` limits nesting. [pw-aria] [pw-release] [pw-types] **[doc]** Verbatim output for the test Page (1.64.1): **[measured]**

  ```yaml
  # mode: 'ai'
  - main [ref=e2]:
    - heading "Hello" [level=1] [ref=e3]
    - paragraph [ref=e4]: Low contrast text
    - button [ref=e6]
    - generic [ref=e7]: wide
    - generic [ref=e8]: rendered
  # boxes: true
  - main [box=8,21,1264,148]:
    - heading "Hello" [level=1] [box=8,21,1264,37]
    - paragraph [box=8,80,1264,18]: Low contrast text
    - img [box=8,114,16,16]
    - button [box=28,127,16,6]
    - text: wide rendered
  ```

  The `ai` mode silently dropped the unnamed `<img>` (ref `e5` is missing), so the snapshot cannot stand in for an a11y check. **[measured]**
- **Screenshots and layout.** `page.screenshot()` took about 15 to 30 ms on the test Page. A real layout engine makes overflow checks trivial: `document.documentElement.scrollWidth` returned 3008 against `innerWidth` 1280. **[measured]**
- **axe.** `@axe-core/playwright` provides `new AxeBuilder({ page }).withTags([...]).include(...).exclude(...).disableRules(...).analyze()`. [axe-pw] **[doc]** Injecting `axe.min.js` with `page.addScriptTag` and calling `axe.run` works without that package. **[measured]**

### Puppeteer

- `npm i puppeteer` downloads Chrome for Testing (~170 to 282 MB depending on OS) and, since v21.6.0, chrome-headless-shell into `~/.cache/puppeteer`. `puppeteer-core` downloads nothing and needs `executablePath` or `channel`. [pptr-install] **[doc]**
- `headless: true` is new headless (full Chrome). `headless: 'shell'` uses chrome-headless-shell, which "does not match the behavior of the regular Chrome completely but it is currently more performant for automation tasks where the complete Chrome feature set is not needed." [pptr-headless] **[doc]**
- Chrome's own description of the shell: the old headless implementation as a standalone binary, with far fewer dependencies (no X11/Wayland or D-Bus), recommended for "automated screenshotting and web scraping". It can be installed by itself with `npx @puppeteer/browsers install chrome-headless-shell@stable`. [chrome-shell] **[doc]**
- The signals are the same as Playwright's (`pageerror` and `console` events, screenshots, `addScriptTag` for axe). `puppeteer-core` is larger than `playwright-core` (32 MB with 23 packages vs. 14 MB with none) and has no ARIA-snapshot YAML equivalent. **[measured]** Puppeteer has `page.accessibility.snapshot()` returning a JSON tree. **[unverified]**: not run here.

### Lightpanda

A headless browser written from scratch in Zig, not based on Chromium. It serves CDP for Puppeteer (`puppeteer.connect`) and also WebDriver BiDi. It claims about 9x faster and 16x less memory than headless Chrome on a 100-page network benchmark. Its PNG and PDF dumps are "a text-only rendering", its layout is "still improving", it ships only as nightly builds, it is licensed AGPL-3.0, telemetry is on by default, and there is no native Windows build. [lightpanda] **[doc]** Not measured here. Without screenshots or trustworthy layout, it covers the same signals as jsdom.

## DOM emulators (no browser binary)

### jsdom

- Scripts run only with `runScripts: "dangerously"`. The README warns: "The jsdom sandbox is not foolproof … only use this when feeding jsdom code you know is safe." [jsdom] **[doc]**
- A `VirtualConsole` captures console calls, and its `"jsdomError"` event reports script errors and not-implemented features. [jsdom] **[doc]**
- **No layout.** The README lists it as out of scope, and layout-related properties return zeros. `pretendToBeVisual` only fakes `requestAnimationFrame` and friends: "jsdom still does not do any layout or rendering." Canvas needs the optional `@napi-rs/canvas` package. [jsdom] **[doc]** In the measured run, `getBoundingClientRect()` returned all zeros, and so did `scrollWidth`. **[measured]**
- **Gotchas.** An unhandled promise rejection in Page code surfaced as a Node-process `unhandledRejection`, not as a `jsdomError`. axe itself triggered a `getContext()` not-implemented `jsdomError`, which is noise. **[measured]**

### happy-dom

- **JavaScript evaluation is off by default** in current versions (`enableJavaScriptEvaluation: false`, with the old setting deprecated). With it off, inline scripts silently did nothing in the measured run. Turning it on prints a warning that "a VM Context is not an isolated environment … the attacker can escape the VM", and recommends running Node with `--disallow-code-generation-from-strings --frozen-intrinsics`. [happy-dom-types] **[measured]**
- It was the fastest option measured (0.39 to 0.50 s wall time). It does no layout (`scrollWidth` 0). Errors arrived through both the `console.error` hook and `window` `error`. Unhandled rejections again went to the Node process. **[measured]**

### axe in emulators

The axe-core README says "There is limited support for JSDOM" and "the `color-contrast` rule is known not to work with JSDOM". [axe] **[doc]** Measured: both emulators found `button-name` and `image-alt`, but reported `color-contrast` as `incomplete` rather than as a violation. The real browser reported all three as violations. jsdom also returned `landmark-one-main` and `page-has-heading-one` as `incomplete`. **[measured]**

## a11y engines

### axe-core

- "Can find on average 57% of WCAG issues automatically", "returns zero false positives (bugs notwithstanding)". `incomplete` means "manual review is needed". [axe] **[doc]**
- Result shape: `violations`, `passes`, `incomplete`, `inapplicable`. Each rule has `id`, `impact`, `description`, `help`, `helpUrl`, `tags`, `nodes`. Each node has `html`, `impact`, `target`, `any`/`all`/`none`, and, for violations and incomplete results only, `failureSummary`. [axe-api] **[doc]**
- `resultTypes: ['violations']` caps the other categories at one node each and "can greatly speed up the tail end performance of axe" by avoiding unique-selector generation. `runOnly` takes tags such as `wcag2a`, `wcag2aa`, `best-practice`. [axe-api] **[doc]**
- A one-line-per-finding rendering of the real-browser run: **[measured]**

  ```text
  critical button-name: Buttons must have discernible text -> button
  serious color-contrast: Elements must meet minimum color contrast ratio thresholds -> p
  critical image-alt: Images must have alternative text -> img
  ```

### Lighthouse

It requires Node 22+ and a locally installed Chrome (or `CHROME_PATH`). Its categories are performance, accessibility, best-practices and SEO, and it outputs JSON, HTML or CSV. It applies 4x CPU and slow-4G throttling by default and warns that scores vary between runs. [lighthouse] **[doc]** Its accessibility category is axe-core based **[unverified here: not stated on the README]**. At 96 MB of dependencies plus Chrome **[measured]**, with throttled multi-second runs **[unverified duration]**, it is far heavier than axe alone. Chrome DevTools MCP exposes it as `lighthouse_audit`, excluding performance. [cdt-tools] **[doc]**

## Size

Size needs no tooling: `fs.statSync().size` and `node:zlib` `gzipSync` / `brotliCompressSync` are in the Node standard library. No third-party source was needed.

## Layout problems

None of the tools above has a "layout lint". In a real browser the options are:

- `page.evaluate` checks such as horizontal overflow (`scrollWidth > innerWidth`), elements outside the viewport, or zero-size visible elements. **[measured]** for overflow.
- `ariaSnapshot({ boxes: true })` for geometry an Author can read as text. [pw-types] **[doc]**
- A screenshot for visual judgment, which costs image tokens.

Visual-regression tools (BackstopJS, Playwright `toHaveScreenshot`) need a baseline image, which a first iteration does not have. **[unverified]**: not researched further.

## How agent browser tools shape output

### Playwright MCP (`@playwright/mcp`)

- Requires Node 20+. Tools include `browser_snapshot` ("better than screenshot"), `browser_console_messages`, `browser_take_screenshot`, `browser_evaluate` and `browser_network_requests`. Opt-in caps (`--caps=testing` and others) add assertion tools such as `browser_verify_text_visible`. Flags include `--headless` (it is headed by default), `--isolated`, `--output-dir`, `--snapshot-mode full|none` and `--snapshot-boxes`. [pw-mcp] **[doc]**
- Microsoft's README on MCP vs. CLI: "CLI invocations are more token-efficient: they avoid loading large tool schemas and verbose accessibility trees into the model context." It keeps MCP for "specialized agentic loops that benefit from persistent state". [pw-mcp] **[doc]**
- **Observed response format** (the installed MCP server, version not checked): **[measured]**

  ```markdown
  ### Page
  - Page URL: data:text/html;base64,…
  - Page Title: Test Page
  - Console: 2 errors, 1 warnings
  ### Snapshot r2
  - [Snapshot](.playwright-mcp/page-2026-12-13T13-30-05-420Z.yml)
  ### Events
  - New console entries: .playwright-mcp/console-2026-12-13T13-30-05-349Z.log#L1-L2
  ```

  The snapshot file holds the same YAML as `mode: 'ai'`, with a ref prefix per frame or session (`[ref=f82e2]`). The console log lines look like `[      24ms] [LOG] booted {n: 1} @ :11`. `browser_console_messages` returns `Total messages: 4 (Errors: 2, Warnings: 1)`, then one line per message, with full stack traces for errors.
- **Observed gotchas.** `file:` URLs are blocked by default ("Access to "file:" protocol is blocked"). A `data:` URL works, but then every stack frame repeats the entire base64 Page, which wastes a lot of tokens. Output files land in `.playwright-mcp/` in the working directory, along with a `.gitignore` containing `*`. **[measured]** Whether a flag lifts the `file:` block was not checked. **[unverified]**

### Playwright CLI (`@playwright/cli`, `playwright-cli`)

Microsoft calls it "the best fit" for coding agents and describes it as "Token-efficient. Does not force page data into LLM." It is headless by default, `--skills` installs skills into `.claude/skills` (or `--skills=agents`), and it requires Node 20+. Commands include `open`, `snapshot`, `console [min-level]` and `screenshot [ref]`. Replies use the same `## Page` / `## Snapshot` Markdown shape. Its install instructions use `npm install -g`. [pw-cli] **[doc]**

### Chrome DevTools MCP (`chrome-devtools-mcp`)

Google's server ships as both an MCP server and a `chrome-devtools` CLI, built on Puppeteer. Tools include `take_snapshot` (a text accessibility tree with element uids), `list_console_messages` / `get_console_message` (paged, optional stack traces, source-mapped), `take_screenshot` (which can save to a file), `evaluate_script`, `lighthouse_audit`, performance traces with insights, and heap snapshots. `--slim` exposes a reduced tool set. It supports only Chrome and Chrome for Testing, and usage statistics are on by default. [cdt-mcp] [cdt-tools] **[doc]** The exact snapshot layout is not documented on those pages. **[unverified]**

### agent-browser (Vercel Labs)

A native Rust CLI with a background daemon that keeps the browser open between commands and closes it after an hour idle. It downloads Chrome for Testing on `agent-browser install`. `snapshot` returns "compact text with a ref such as `@e1`" (e.g., `- link "Learn more" [ref=e1]`), `-i` limits output to interactive elements, and `console`, `errors` and `screenshot` are commands. [agent-browser] **[doc]** No startup figures are published. **[doc]**

### Common patterns

1. An accessibility-tree YAML with refs serves as the primary page representation, with screenshots opt-in.
2. Counts come first (`Console: 2 errors, 1 warnings`), with detail behind a file link or a follow-up call.
3. Large payloads are written to files and referenced, not inlined.
4. A persistent daemon or MCP session avoids paying browser launch on every command. In a one-shot check, Solofold pays launch every iteration (0.14 to 0.34 s measured with the shell).
5. Vendors themselves are moving coding agents from MCP to CLI plus skills to save schema tokens.

## Neutral comparison

| | Playwright + headless shell | Playwright / Puppeteer + full Chrome | Puppeteer + shell | jsdom | happy-dom | Lightpanda |
|---|---|---|---|---|---|---|
| Runtime errors incl. async | yes | yes | yes | yes (rejections via Node process) | yes (opt-in JS; rejections via Node process) | CDP events **[unverified]** |
| Console capture | yes, buffered API | yes | yes | yes (`VirtualConsole`) | yes (console hook) | **[unverified]** |
| axe violations | all rules | all rules | all rules | no `color-contrast` | no `color-contrast` | **[unverified]** |
| Layout / overflow | yes | yes | yes | no | no | limited ("still improving") |
| Screenshot | yes | yes | yes | no | no | no (text-only dump) |
| ARIA snapshot YAML | built in (`ai` mode, boxes) | built in (Playwright) | JSON tree **[unverified]** | no | no | no |
| JS-execution safety | browser sandbox | browser sandbox | browser sandbox | "not foolproof" | "VM can escape" | browser process |
| npm footprint | 14 MB, 0 deps | 14–32 MB | 32 MB | 23 MB | 21 MB | binary, not npm |
| Browser binary | ~200 MB | ~170–370 MB, or system Chrome | ~200 MB **[unverified size]** | none | none | single binary, size **[unverified]** |
| Wall time, full test pipeline | 0.9–1.9 s | 31–36 s (incl. ~30 s close) | not measured | 0.7 s | 0.45 s | not measured |

## Not verified

- Root cause of the slow `browser.close()` (about 30 s with full Chrome, about 10 s with a mismatched shell revision); possibly specific to this machine.
- Linux and CI timings and footprint. Everything here was measured on one macOS arm64 machine.
- Puppeteer, Lightpanda and Lighthouse timings (not run).
- Whether Lighthouse's a11y category is axe-core based (widely known, but not stated on the source read).
- Whether a Playwright MCP flag permits `file:` URLs, and the MCP server version observed.
- Chrome DevTools MCP snapshot text layout.
- Puppeteer `page.accessibility.snapshot()` shape.
- Download (compressed) sizes. Only on-disk sizes were measured.

## Sources

- [pw-browsers] Playwright, Browsers: https://playwright.dev/docs/browsers
- [pw-aria] Playwright, ARIA snapshots: https://playwright.dev/docs/aria-snapshots
- [pw-release] Playwright release notes (v1.56, v1.57, v1.59, v1.60, v1.64): https://playwright.dev/docs/release-notes
- [pw-types] `playwright-core@1.64.1` `types/types.d.ts` (`ariaSnapshot`, `consoleMessages`, `pageErrors`), read from the installed package
- [pw-mcp] Playwright MCP README: https://github.com/microsoft/playwright-mcp
- [pw-cli] Playwright CLI README: https://github.com/microsoft/playwright-cli
- [pptr-install] Puppeteer, Installation: https://pptr.dev/guides/installation
- [pptr-headless] Puppeteer, Headless modes: https://pptr.dev/guides/headless-modes
- [chrome-shell] Chrome for Developers, chrome-headless-shell: https://developer.chrome.com/blog/chrome-headless-shell
- [jsdom] jsdom README: https://github.com/jsdom/jsdom
- [happy-dom-types] `happy-dom@21.0.4` `lib/browser/DefaultBrowserSettings.js` and `IBrowserSettings.d.ts`, plus its runtime warning text (https://github.com/capricorn86/happy-dom/wiki/JavaScript-Evaluation-Warning)
- [axe] axe-core README: https://github.com/dequelabs/axe-core
- [axe-api] axe-core API: https://github.com/dequelabs/axe-core/blob/develop/doc/API.md
- [axe-pw] `@axe-core/playwright` README: https://github.com/dequelabs/axe-core-npm/blob/develop/packages/playwright/README.md
- [lighthouse] Lighthouse README: https://github.com/GoogleChrome/lighthouse
- [cdt-mcp] Chrome DevTools MCP README: https://github.com/ChromeDevTools/chrome-devtools-mcp
- [cdt-tools] Chrome DevTools MCP tool reference: https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md
- [agent-browser] agent-browser README: https://github.com/vercel-labs/agent-browser
- [lightpanda] Lightpanda README: https://github.com/lightpanda-io/browser
