# Check

## Purpose

`solofold check` builds the Page, then tests the shipped `dist/page.html` in a headless browser. It reports what the Author must fix, with the counts first, and writes the large payloads to files.

## Interface

- **Command:** `solofold check`. It has no flags in v0. Runtime output spells it for the Project's package manager, for example `pnpm check` ([diagnostics.md](diagnostics.md)).
- **Exit codes:**
  - **0:** no errors. Warnings may remain.
  - **1:** at least one error, including a build error.
  - **2:** check itself couldn't run: the browser didn't launch, the browser phase timed out, or check crashed internally. The eval counts such a Trial as invalid, not failed ([eval.md](eval.md)).
- **Output:** stdout and stderr follow [diagnostics.md](diagnostics.md). Check's sections are listed under [Output](#output).
- **`.solofold/check/`:** replaced on every run. It holds:
  - `report.md`: every finding
  - `aria.yml`: the ARIA snapshot of the initial view
  - `aria-<route>.yml`: one per checked route
  - `axe.json`: the raw axe results
  - `screenshot-light.png` and `screenshot-dark.png`
  - `screenshot-<route>-light.png` and `screenshot-<route>-dark.png`: one pair per checked route
  - `size.txt`: the full per-module size table
  - `network.txt`: every request the Page made
  - for a `hydrate` Page with a snapshot mismatch, the diff file that the diagnostic names
- **What check needs from the build:**
  - The build always writes an external source map to `.solofold/page.js.map`, so the Page pays nothing for it.
  - The Page's script carries a `//# sourceURL=` comment, so stack frames stay identifiable after unpacking.
- **Toolchain dependencies:** `playwright-core` and chrome-headless-shell (shared with prerender, [build.md](build.md)), `axe-core`, `eslint`, `eslint-plugin-baseline-js` and `@eslint/css`.

## Behavior

### Build, then verify

- Check runs the whole `solofold build` pipeline ([build.md](build.md)). Build errors are printed and end the run with exit 1, before the browser starts.
- Check never repeats the build's type-check, and it never tests a stale Page.
- Every signal below runs on every check. Nothing can be turned off.

### Ensure-browser step

- One shared step fetches chrome-headless-shell into Playwright's shared cache when it's missing. It prints one line when it downloads and skips the download when the browser is already there.
- Check runs it first. The build runs it for `static` and `hydrate` Pages ([build.md](build.md)), and `init` reaches it through check ([scaffolding.md](scaffolding.md)). So a fresh clone or CI works without `init`.
- The download time doesn't count toward the browser phase's 30 s timeout.

### Environment

- **Engine:** Playwright driving chrome-headless-shell, the same binary as prerender.
- **URL:** the Page loads as a `file://` URL.
- **Viewport:** 1280×720, the same as the eval graders.
- **Settling:** the prerender rule: `load`, then 100 ms without DOM changes, capped at 5 s.
- **Process:** one browser launch per run and no daemon. The run ends with `process.exit()`, because `browser.close()` took about 30 s in the research.
- **The Page as shipped:** a `client` Page is tested packed whenever it ships packed. A `static` Page gets no extra step.

### Signals

1. **Runtime errors:** uncaught exceptions and unhandled rejections, at load, on each route and during auto-smoke.
2. **Console:** `console.error` and `console.warn`.
3. **Network:**
   - **Remote subresources:** each request from the network of type image, font, stylesheet, script or media, including CSS `url()`. The build leaves `http(s)` asset URLs as they are ([assets.md](assets.md)), and check reports each one as not self-contained.
   - **Data requests:** `fetch`, XHR, WebSocket and EventSource requests go out for real and are listed. A failed one is reported.
4. **axe-core,** in `prefers-color-scheme: light` and `dark`.
5. **ARIA snapshot,** written to a file and never printed.
6. **Screenshots,** in light and dark. Both matter for contrast.
7. **Routes:** see [Routes](#routes).
8. **Auto-smoke:** see [Auto-smoke](#auto-smoke).
9. **Storage keys:** see [Storage keys](#storage-keys).
10. **Oversized images:** each `<img>` whose `naturalWidth` is more than 2× its rendered width × DPR at 1280×720. The finding names the file and suggests `?w=<rendered CSS px × 2>` ([assets.md](assets.md)). CSS background images aren't covered.
11. **Target compatibility:** see [Target compatibility](#target-compatibility).
12. **Size breakdown:** see [Size breakdown](#size-breakdown).
13. **`hydrate` snapshot comparison:** for a `hydrate` Page only, the ARIA snapshot of the prerendered markup with JS off is compared with the snapshot after load. A difference means a visible flash or content shift. The comparison covers the initial view only.

### Routes

- After the initial view's steps and before auto-smoke, check finds routes breadth-first from `a[href^="#/"]` links. It checks at most 5 routes beyond the initial view.
- Per route:
  1. `goto` the Page URL with the route's hash. This fires `hashchange` without a reload.
  2. Settle.
  3. axe in light and dark.
  4. Write `aria-<route>.yml`.
  5. Write `screenshot-<route>-light.png` and `screenshot-<route>-dark.png`.
- Findings on a route are located as `page #/<route> <role> "<name>"` ([diagnostics.md](diagnostics.md)).

### Auto-smoke

- Check works through the controls in document order.
- Each control is picked by role and name, re-queried after every action, and acted on once.
- Actions:
  - buttons: click
  - in-page `#` links: click
  - checkboxes, radios and switches: toggle
  - `<select>`: pick a different option
  - text-like inputs: fill with a value that fits the input type
- Skipped: file inputs, external links and downloads. Navigation that leaves the document is blocked.
- `alert`, `confirm` and `prompt` are accepted automatically.
- Capped at 50 actions or 2 s, whichever comes first.
- Each error is tied to the action that caused it, for example `after click button "Delete"`.
- Auto-smoke runs last, because it changes the Page's state.

### Storage keys

- After auto-smoke, check reads every `localStorage` and `sessionStorage` key.
- Each key must start with the `name` from `package.json`, verbatim, followed by `:`. A scoped name works, for example `@team/invoice:todos`.
- The rule exists because Chromium and WebKit give all `file://` Pages one shared `localStorage`.
- When `package.json` has no `name`, the rule is skipped with one info line.

### Target compatibility

- **JS:** `eslint-plugin-baseline-js` on the final minified bundle, so npm dependencies are covered.
- **CSS:** `@eslint/css` with its `use-baseline` rule on the final CSS. Lightning CSS never warns about features the target lacks, so this is the only check for them.
- **One ESLint run** covers both.
- **Target mapping** from the Project's `browserslist`:
  - `baseline widely available` → `widely`
  - `baseline newly available` → `newly`
  - `baseline YYYY` → that year
- **Any other target query:** compatibility is skipped, with one info line: `compat check skipped: non-Baseline target`. The code carries a `shortcut:` comment.
- Positions are mapped back to source like runtime errors.

### Size breakdown

- Raw bytes of the final output before packing, taken from Rolldown's rendered length per module, CSS per source file after tree-shaking, and assets per file.
- Groups:
  - Author source
  - one group per npm package
  - the VanJS and Solofold runtime
  - the design system
  - assets
  - the HTML shell
- For a packed Page, the packed total is shown next to the unpacked total.
- No size budget in v0.

### Source mapping

- Check maps every stack frame and every compatibility position back to `src/<file>.tsx:line:col` through `.solofold/page.js.map`.
- It drops frames from VanJS and Solofold internals.
- When an error comes from a dependency, it keeps the first npm frame and reports it by package name.

### Severity

- **Error (exit 1):**
  - a build error
  - an uncaught exception or unhandled rejection
  - `console.error`
  - an axe violation of impact `critical` or `serious`, in either color scheme
- **Warning (exit 0):**
  - `console.warn`
  - a remote subresource
  - a failed data request
  - an axe violation of impact `moderate` or `minor`
  - a target-compatibility finding
  - an oversized image
  - an unprefixed storage key
  - a snapshot mismatch on a `hydrate` Page
- **Info:** the routes checked, the smoke summary, the size line, the list of data requests, the skipped-rule lines and the paths of the written artifacts.

### Order and speed

1. Ensure the browser.
2. Build, stopping on errors.
3. In parallel: target compatibility, the size breakdown, and launching the browser.
4. `hydrate` only: snapshot the prerendered markup in a context with JS off.
5. In the main context, collecting errors, console and network throughout:
   1. Load and settle.
   2. ARIA snapshot.
   3. axe in light, then the light screenshot.
   4. Switch to dark through `emulateMedia`, without a reload.
   5. axe in dark, then the dark screenshot.
6. Routes.
7. Auto-smoke.
8. Storage keys.
9. Report, then `process.exit()`.

- **Budget:** at most 3 s p50 after the build on eval Pages, plus at most 0.5 s p50 per route beyond the initial view.
- **Hard timeout:** 30 s on the browser phase. Hitting it ends the run with exit 2.

### Output

The shape, ordering, dedupe, caps and crash line follow [diagnostics.md](diagnostics.md). Check's stdout holds, in this order:

1. The verdict line: `check: OK|FAIL <n> errors, <m> warnings`.
2. `## Errors` and `## Warnings`.
3. Info lines:
   - `routes: <n> checked`
   - `smoke: <n> actions, <m> errors`
   - one size line, for example `size: 7.5 KB raw (packed 4.1 KB); largest: src 3.2 KB, vanjs 1.9 KB, ui 1.1 KB`. `(packed …)` appears only for a packed Page.
   - `compat check skipped: non-Baseline target`, and the storage-key skip line, when they apply
4. `## Network`, only when the Page made requests.
5. `## Files`: the paths of the artifacts. The ARIA snapshot appears as its path and line count.

## Diagnostics

Check also passes through third-party codes: `axe/<rule>` and `baseline/<feature>`.

| Code | Severity | When |
|---|---|---|
| `sf/uncaught-error` | error | An uncaught exception or unhandled rejection, at load, on a route or during auto-smoke. |
| `sf/console-error` | error | The Page calls `console.error`. |
| `sf/console-warn` | warning | The Page calls `console.warn`. |
| `sf/remote-asset` | warning | A remote request of type image, font, stylesheet, script or media. The Page isn't self-contained. |
| `sf/data-request-failed` | warning | A `fetch`, XHR, WebSocket or EventSource request fails. |
| `sf/oversized-image` | warning | An `<img>`'s `naturalWidth` exceeds 2× its rendered width × DPR. `fix:` suggests `?w=<rendered CSS px × 2>`. |
| `sf/storage-key` | warning | A `localStorage` or `sessionStorage` key lacks the `<package.json name>:` prefix. Located at `page`. `fix:` names the prefixed key. |
| `sf/hydrate-mismatch` | warning | A `hydrate` Page's ARIA snapshot with JS off differs from the one after load. Located at `page`, with the diff in a file. |

## Acceptance criteria

- **CHECK-1 (M1)** In a Project with a type error, `check` prints the build's diagnostics, launches no browser and exits 1.
- **CHECK-2 (M1)** After a source edit, a single `check` reports the effect of that edit without a separate `build`.
- **CHECK-3 (M1)** A Page that logs `location.protocol`, `innerWidth` and `innerHeight` through `console.warn` shows `file:` and 1280×720 in check's warnings.
- **CHECK-4 (M1)** An exception thrown at load, and a rejected promise nobody handles, each yield `sf/uncaught-error` and exit 1.
- **CHECK-5 (M1)** `console.error` yields `sf/console-error` and exit 1. `console.warn` alone yields `sf/console-warn` and exit 0.
- **CHECK-6 (M1)** `.solofold/page.js.map` exists after the build. `dist/page.html` contains a `//# sourceURL=` comment and no source map.
- **CHECK-7 (M1)** An error thrown in `src/List.tsx` is located at its line in `src/List.tsx`, and no reported frame points into VanJS or Solofold internals. An error thrown inside an npm package names that package.
- **CHECK-8 (M1)** A button without an accessible name yields an axe error and exit 1. A violation of impact `moderate` or `minor` yields a warning and exit 0.
- **CHECK-9 (M1)** A color pair that fails contrast only in dark mode is reported.
- **CHECK-10 (M1)** With chrome-headless-shell missing from Playwright's cache, check prints one download line and then runs. The next check downloads nothing.
- **CHECK-11 (M1)** When the browser fails to launch, or the browser phase exceeds 30 s, check exits 2. Time spent downloading the browser doesn't count toward the 30 s.
- **CHECK-12 (M1)** The process exits within 1 s of printing the report.
- **CHECK-13 (M1)** An artifact written by a previous run that the current run doesn't produce is gone from `.solofold/check/` afterward.
- **CHECK-14 (M3)** `aria.yml`, `axe.json`, `screenshot-light.png` and `screenshot-dark.png` exist after a run. Stdout gives the ARIA snapshot's path and line count, never its content.
- **CHECK-15 (M3)** A Page that counts its loads in `sessionStorage` loads once before auto-smoke: the dark pass doesn't reload the Page.
- **CHECK-16 (M3)** Each of an `<img>`, a font, a stylesheet, a script, a `<video>` and a CSS `url()` loaded from `https://` yields `sf/remote-asset`, and check exits 0 when nothing else fails.
- **CHECK-17 (M3)** A `fetch` to a remote URL is listed under `## Network` and in `network.txt` and isn't flagged. A `fetch` that fails yields `sf/data-request-failed`. A Page without requests prints no `## Network` section.
- **CHECK-18 (M3)** A Page linking to 7 `#/` routes gets `aria-<route>.yml` and both route screenshots for exactly 5 of them, found breadth-first, and prints `routes: 5 checked`. A violation that exists only on `#/settings` is located as `page #/settings <role> "<name>"`.
- **CHECK-19 (M3)** Auto-smoke clicks each button and in-page `#` link, toggles each checkbox, radio and switch, picks a different `<select>` option and fills each text-like input, each once, in document order. It skips file inputs, external links and downloads, and the Page is still on its own document afterward.
- **CHECK-20 (M3)** A handler that calls `confirm` doesn't stall auto-smoke. A Page with 80 controls stops at 50 actions, and auto-smoke never runs longer than 2 s.
- **CHECK-21 (M3)** A handler that throws yields `sf/uncaught-error` located with `after click button "<name>"`. Stdout prints `smoke: <n> actions, <m> errors`.
- **CHECK-22 (M3)** After auto-smoke, a key `todos` written by the Page yields `sf/storage-key` with `fix:` naming `<name>:todos`. In a Project named `@team/invoice`, the key `@team/invoice:todos` yields nothing. Without a `name`, check prints one info line and no storage-key warning.
- **CHECK-23 (M3)** An `<img>` with a 3000 px wide source rendered 400 CSS px wide yields `sf/oversized-image` naming the file and suggesting `?w=800`. The same source as a CSS background image yields nothing.
- **CHECK-24 (M3)** Under `baseline widely available`, `Promise.try` in Author source yields a `baseline/Promise.try` warning located in `src/`, and the same call inside an npm package is reported too. A CSS feature beyond the target yields a warning from `use-baseline`. Under `chrome >= 120`, check prints `compat check skipped: non-Baseline target` and no compatibility findings.
- **CHECK-25 (M3)** Stdout has one size line with the raw total and the three largest groups. `size.txt` lists every module under its group: Author source, each npm package, the VanJS and Solofold runtime, the design system, assets and the HTML shell. No size produces a warning or an error.
- **CHECK-26 (M3)** On the eval's M2 Pages, check takes at most 3 s p50 after the build, plus at most 0.5 s p50 per route beyond the initial view.
- **CHECK-27 (M5)** A `client` Page that ships packed is tested packed, and the size line shows `(packed …)` next to the raw total.
- **CHECK-28 (M5)** A `hydrate` Page whose markup with JS off differs from its markup after load yields `sf/hydrate-mismatch` located at `page`, and the diff file it names exists. A `static` Page gets no comparison.

## Known limits

- Compatibility checking is best-effort. It misses aliases and instance methods, and feature guards cause false positives. A target outside the Baseline queries isn't checked at all.
- Auto-smoke acts on each control once, within 50 actions or 2 s, and reports only errors. It doesn't verify that an action had the intended effect.
- Data requests go out for real, so their results depend on the network at check time.
- Oversized-image detection covers `<img>` only, not CSS background images.
- At most 5 routes beyond the initial view are checked. The `hydrate` comparison covers the initial view only.
- The storage-key rule sees only the keys that exist after load, the routes and auto-smoke.
- Postponed in [Not in v0](README.md#not-in-v0): [layout checks](README.md#layout-checks-in-check), [Author-written interaction tests](README.md#author-written-interaction-tests), a [mobile viewport](README.md#mobile-viewport-in-check), [npm path routers](README.md#npm-path-routers) and [persistence with blocked storage](README.md#persistence-with-blocked-storage).

## Decided in

- [Check: what it runs and reports](https://github.com/abduelhamit/solofold/issues/15)
- [Asset handling: images, SVG, fonts and embedded data](https://github.com/abduelhamit/solofold/issues/17): oversized-image and remote-asset warnings
- [Diagnostic conventions: shape, wording and doc pointers of build and check output](https://github.com/abduelhamit/solofold/issues/18): the pruned stdout and `report.md`
- [Project scaffolding: what a fresh project contains and how the Author starts one](https://github.com/abduelhamit/solofold/issues/19): the ensure-browser step
- [In-page routing and state persistence](https://github.com/abduelhamit/solofold/issues/20): routes and `sf/storage-key`
- [Write spec: check and eval](https://github.com/abduelhamit/solofold/issues/28): remote subresources are a warning, not an error, and the `sf/*` code names
- [ADR 0004: Prerender in headless Chromium](../adr/0004-prerender-in-headless-chromium.md)
