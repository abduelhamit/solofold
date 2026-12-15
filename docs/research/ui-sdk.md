# UI SDK (vercel-labs/ui): packages, size, binding cost and the agent claim

Fact-check of a third-party Library for a design-system decision. Collected 2026-12-15 against `@ui-sdk/*@0.1.0-beta.25` and repo commit [`21c25165`][repo]. It decides nothing.

Terms follow [GLOSSARY.md](../../GLOSSARY.md): the **Page** is the single self-contained HTML file, the **Author** is the agent.

Status markers: **[doc]** is stated by the primary source linked. **[measured]** was run locally (setup below). **[unverified]** is neither.

## Summary

- **Beta, one month on npm, 21 releases.** Seven packages (`@ui-sdk/core`, `web`, `react`, `vue`, `svelte`, `solid`, `angular`), always released together at one version. Latest `0.1.0-beta.25` (2026-12-10). The README says "APIs, documentation, and behavior may change before general availability". Beta.25 alone carries one change labeled "Breaking" and one that makes existing Enter/Space handlers fire twice. **[doc]**
- **No single behavior fits a 1.5 KB budget except the two pure helpers.** Minified raw ESM (esbuild): `createSelection` 1.9 KB and `createTypeahead` 1.8 KB. `createRovingFocus` is 7.8 KB, `createPopup` 44.7 KB, and the `definePrimitive` kernel that every stateful behavior needs is a 9.2 KB floor. **[measured]**
- **The components are 25 to 155 KB raw each.** Core primitives (no framework binding): Tabs 44.7 KB, Field 24.9 KB, Toast 60.8 KB, Tooltip 86.3 KB, Dialog 125.6 KB, Menu 155.0 KB. As custom elements (`@ui-sdk/web`): Tabs 81.6 KB raw / 30.4 KB gzip. Tabs, Menu, Tooltip, Dialog, Toast and Field together are 301 KB raw / 107 KB gzip. All of `@ui-sdk/core` is 957 KB raw. Tree-shaking works (`sideEffects` is set, and an unused import emits 0 bytes). **[measured]**
- **The core is framework-free, has zero dependencies and is not headless in the "returns props" sense.** A primitive keeps state in its own store (`get`/`set`/`subscribe`). Slots compute attribute objects, and a part's `bind(el)` attaches listeners and touches the DOM directly (focus, `showPopover`, `inert`, scroll lock, positioning). Behaviors like `createRovingFocus` and `createPopup` take the primitive context, so they cannot be used without `definePrimitive`. **[doc]** **[measured]**
- **A VanJS binding works with 8 lines of glue.** A happy-dom proof drives the core Tabs primitive from `van.state` in both directions (arrow keys, ARIA wiring, and `aria-selected` follow `van.state`). The glue uses `@ui-sdk/core/renderer`, which upstream calls "not public API, may change with any release". Upstream's own generic adapters are about 2,000 (Solid) to 2,850 (Web Components) lines. **[measured]** **[doc]**
- **Native platform: Popover API yes, `<dialog>` no, anchor positioning when it is safe.** Dialogs, menus, tooltips, toasts and backdrops go into the top layer with `popover="manual"` plus `showPopover()`. Modality (focus trap, `inert` on the page, scroll lock) is JavaScript, and a Dialog renders `role="dialog"` on its own element, not a native `<dialog>`. Positioning uses CSS anchor positioning when it is supported and the popup is not animated. Otherwise it falls back to a 1,100-line JavaScript placer. **[doc]**
- **"Agents work the controls directly" means an in-page JavaScript bridge, not ARIA.** `createAgent()` exposes `snapshot`, `query` and `act`. The app forwards them to its own model, or registers them through WebMCP (`document.modelContext.registerTool`). It lists only ui-sdk components (a plain `<button>` is invisible to it) and calls component APIs instead of dispatching input events. The bridge costs 66 KB raw / 25 KB gzip. **[doc]** **[measured]**
- **The 2x/half-cost claim is vendor-run, n=3 per row, one task, Sonnet via Claude Code.** The published benchmark compares ARIA-snapshot browser tools with the bridge, not screenshots with the bridge. Current numbers are 13 s vs 53–58 s and $0.021 vs $0.117–0.143. The homepage sentence predates the benchmark by six days. **[doc]**
- **The skill is 84 KB of Markdown (about 21k tokens), framework-agnostic in prose, and leans on `node_modules` docs.** The per-package Markdown docs are large: `@ui-sdk/web/docs` holds 3.1 MB and `core.md` is 809 KB. React gets 38 mentions in the skill, Vue 13, Svelte 11, Solid 13 and Angular none. **[measured]**
- **Health:** 9,057 stars, 330 forks, 235 open issues, 711 closed, 35 open PRs. There have been 1,293 commits in 7 weeks (125–250 a week), and 87% are by one author (`shadcn`, 1,130). Weekly npm downloads are 2.4 M for core and 197 k for web. **[measured]**

## Measurement setup

Apple M2 Pro, macOS 27.2.1, Node 24.22.2, npm. Installed into a scratch directory with `--ignore-scripts`: `@ui-sdk/core@0.1.0-beta.25`, `@ui-sdk/web@0.1.0-beta.25`, `esbuild@0.28.2`, `vanjs-core@1.6.2`, `happy-dom@21.0.4` and `@happy-dom/global-registrator@21.0.4`. The scripts in [`ui-sdk/`](ui-sdk/) take that directory as their argument:

- [`size.mjs`](ui-sdk/size.mjs): every size table below.
- [`vanjs-tabs.mjs`](ui-sdk/vanjs-tabs.mjs): the VanJS binding proof, with asserts.
- [`web-tabs-markup.mjs`](ui-sdk/web-tabs-markup.mjs): what `<ui-tabs>` renders.

Bundling uses esbuild `bundle`, `minify`, `format: esm`, `target: es2022` and `platform: browser`. Conditions are `production` (so `#dev` resolves to the dev stub), with `NODE_ENV=production`. Each entry is a single `export { x } from …` or `import "…"`. Sizes are raw / gzip level 9 / brotli quality 11, in bytes, from Node `zlib`.

## 1. Packages and releases

| Package | Latest | First on npm | Versions on npm | Weekly downloads (Dec 8–14) | Unpacked |
|---|---|---|---|---|---|
| `@ui-sdk/core` | 0.1.0-beta.25 (2026-12-10) | 2026-11-12 | 22 | 2,435,243 | 7.1 MB, 844 files |
| `@ui-sdk/react` | same | 2026-11-12 | 22 | 1,958,034 | |
| `@ui-sdk/web` | same | 2026-11-12 | 22 | 197,492 | 6.7 MB, 483 files |
| `@ui-sdk/solid` | same | 2026-11-12 | 22 | 138,701 | |
| `@ui-sdk/svelte` | same | 2026-11-12 | 22 | 55,603 | |
| `@ui-sdk/vue` | same | 2026-11-12 | 22 | 52,020 | |
| `@ui-sdk/angular` | same | 2026-11-30 | 5 | 7,234 | |

**[measured]** from `npm view` and `api.npmjs.org/downloads`. The download counts include CI and mirrors. Why a one-month-old beta shows 2.4 M a week was not investigated **[unverified]**.

- **Release process.** Changesets in `pre` mode with tag `beta`, and a `fixed` group, so all seven packages share one version ([releasing.md][releasing], [`.changeset/config.json`][changeset]). **[doc]**
- **Cadence.** 21 betas were published between 2026-11-12 and 2026-12-10 (`0.0.0-stage`, then beta.1 to beta.25, with 11, 15, 21 and 22 in the changelog but not on npm). **[measured]**
- **Breaking changes.** Since every release is `0.1.0-beta.N`, semver says nothing. The core changelog has 24 "Patch Changes" and 4 "Minor Changes" sections (beta.1, .17, .24, .25). Beta.25 contains `2d80edd`, explicitly "Breaking: inside a toolbar, arrow keys now only move focus and no longer check the next item…". It also contains `48900d3`: "If you handled Enter or Space yourself on a non-button part with a `press`, remove it … otherwise it presses twice." ([core CHANGELOG][changelog]) **[doc]**
- **Deprecations:** none. Zero hits for "deprecat" in all seven changelogs, and the npm `deprecated` field is unset. **[measured]**
- **Stability labels.** Every export is tagged `@stable` ("follows semver") or `@experimental` ("may change in any minor release") ([contributing/code.md][code-md]). There are 1,030 `@stable` and 379 `@experimental` tags in `packages/core/src`. The reference page adds: "ui-sdk hasn't reached 1.0 yet, so any of these can still change between releases." **[doc]** **[measured]**

## 2. Framework-free core

- **Dependencies:** `@ui-sdk/core` has no `dependencies` and no `peerDependencies`. Its `package.json` `sideEffects` is `["*.css"]`, and `@ui-sdk/web`'s is `["./src/entries/*.ts", "./dist/entries/*.js"]` (importing an entry defines its elements). The framework packages have `sideEffects: false`. **[measured]**
- **Shape.** The unit is a *primitive* from `definePrimitive({ name, state, api, slots, agent })` ([README][readme], [render-a-primitive][render-doc]). An instance has `get()`, `subscribe(listener)`, `api`, `part(slot, props)`, `setOptions()` and `destroy()` (`PrimitiveInstance` in [`primitive-types.ts`][ptypes]). A slot declares pure `attrs(state)`, `on` handlers, `present(state)`, `press` and `bind(el, part)`. **[doc]**
- **DOM contact.** Core is not "state in, props out" only: `bind(part, el)` attaches listeners and runs the behavior's DOM work, including focus moves, `showPopover()`, `inert`, scroll lock, `ResizeObserver` and positioning. Behaviors take the primitive's context. The signature is `createRovingFocus(context: Pick<PrimitiveContext, "store" | "onDestroy">, options)`, wired through `roving.bind(el, part)` and `roving.tabIndex(state, part)` on parts ([`roving-focus.ts`][roving]). `createPopup(primitiveContext, { preset, … })` and `createSelection(context, options)` are the same. `createTypeahead(timeout)` is the one pure helper: it returns `search(key, labels, current)`. **[doc]**
- **Reactivity contract.** The store has `get`/`set`/`subscribe`. Adapters call `subscribe(part, listener)` and re-read `attrs(part)`. Controlled values arrive through options (`value` + `onValueChange(value, details)`, where `details` has `reason`, `source` and `cancel()`). There are no signals and no framework scheduler. **[doc]**
- **How upstream binds.** The renderer helpers (`attrs`, `bind`, `subscribe`, `present`, `applyAttrs`, …) come from `@ui-sdk/core/renderer`. Its header reads: "For framework renderers only … It isn't documented, it may change with any release, and nothing here is public API." ([`renderer.ts`][renderer]) Core's own framework-free test helper `mount()` ([`testing/mount.ts`][mount], `@experimental`) wires a part in roughly this order: `part = instance.part(slot, props)`, then `applyAttrs(el, attrs(part))`, then `subscribe(part, sync)`, then `bind(part, el)` once the tree is in place. Solid's generic adapter (`use-primitive.tsx`) is 1,972 lines and its Tabs wrapper 117. The Web Components `define-element.ts` is 2,851 lines and its Tabs definition 52. **[doc]** **[measured]**

### VanJS proof ([`vanjs-tabs.mjs`](ui-sdk/vanjs-tabs.mjs), happy-dom) **[measured]**

The whole binding:

```js
const part = (inst, slot, props, el) => {
  const p = inst.part(slot, props)
  const sync = () => applyAttrs(el, attrs(p))
  sync()
  subscribe(p, sync)
  queueMicrotask(() => bind(p, el)) // bind after the tree is in the page, as mount() does
  return el
}
const selected = van.state("a")
const inst = tabs({ id: "t1", defaultValue: "a", loop: true, onValueChange: (v) => (selected.val = v) })
// part(inst, "root", {}, div(part(inst, "list", {}, div(...tabs)), ...panels))
van.derive(() => inst.api.setValue(selected.val))
```

Output:

```text
roles: tablist ok 3 tabs, 3 panels
start: Tab a:true/0 Tab b:false/-1 Tab c:false/-1
after ArrowRight: Tab a:false/-1 Tab b:true/0 Tab c:false/-1 | focused: Tab b | VanJS sees: b
after selected.val = c: Tab a:false/-1 Tab b:false/0 Tab c:true/-1 | VanJS sees: c
panels hidden: true,true,false | tab a controls: t1-panel-a panel a labelledby: t1-tab-a
agent.snapshot(): [{"ref":"c1","component":"tabs","actions":["setValue"],"label":"Sections","value":"c","items":[…3 items…]}, …]
agent.act setValue Tab a: {"ok":true,…} | VanJS sees: a
```

Not covered by the 8 lines: `present()` (parts that mount and unmount, which every popup content needs), re-keying a part when its props change, unsubscribe and unbind on teardown, server rendering, and `id` generation (without `id` the ids come out as `undefined-panel-a`). Only Tabs was tried, in happy-dom, not in a real browser. Bundled without VanJS, this glue plus the Tabs primitive is 52,066 / 19,975 / 18,206 bytes.

## 3. Size

### Behaviors and the floor (bytes raw / gzip / brotli) **[measured]**

| Entry (`@ui-sdk/core`) | Raw | Gzip | Brotli | Modules |
|---|---|---|---|---|
| `import "@ui-sdk/core"` (unused) | 0 | 20 | 1 | 0 |
| `createTypeahead` | 1,849 | 1,018 | 915 | 3 |
| `createSelection` | 1,864 | 868 | 794 | 2 |
| `createRovingFocus` | 7,816 | 3,441 | 3,169 | 8 |
| `definePrimitive` (kernel floor) | 9,178 | 4,164 | 3,879 | 10 |
| `definePrimitive` + `createRovingFocus` | 16,645 | 7,210 | 6,624 | 17 |
| `createPopup` | 44,663 | 17,110 | 15,616 | 30 |
| `definePrimitive` + `createPopup` | 53,608 | 20,804 | 19,007 | 34 |

**Shared floor.** The modules common to every primitive-based bundle (roving focus, popup, and the six components below) are 10 kernel modules: `store`, `part`, `primitive`, `controller`, `derive`, `watchers`, `details`, `keep`, `item-key` and `dev-stub`. They total 9,158 bytes minified, which is the `definePrimitive` row. `createSelection` and `createTypeahead` are standalone and share nothing with it.

### Components (one import each) **[measured]**

| Component | Core primitive raw / gzip / brotli | `@ui-sdk/web` custom elements raw / gzip / brotli | Upstream budget, web, gzip ([size-budget.json][budget]) |
|---|---|---|---|
| Tabs | 44,673 / 17,279 / 15,812 | 81,628 / 30,351 / 27,460 | 21,476 |
| Field | 24,868 / 9,772 / 8,855 | 65,901 / 24,088 / 21,841 | 16,960 |
| Toast (`toastRegion`, `createToaster`, `toast`) | 60,806 / 23,478 / 21,368 | 96,989 / 36,268 / 32,715 | 26,738 |
| Tooltip | 86,301 / 32,524 / 29,383 | 124,705 / 46,227 / 41,388 | 33,595 |
| Dialog | 125,617 / 46,186 / 41,821 | 164,338 / 59,809 / 53,713 | 32,993 |
| Popover | 135,645 / 50,191 / 45,171 | 173,691 / 63,660 / 56,892 | |
| Menu | 154,998 / 57,065 / 51,227 | 205,023 / 74,411 / 66,116 | 44,134 |

| Combined | Raw | Gzip | Brotli |
|---|---|---|---|
| web: Tabs + Menu + Tooltip + Dialog + Toast + Field | 301,155 | 107,467 | 93,254 |
| web: root `export *` | 314,561 | 115,117 | 99,202 |
| web: every entry | 903,161 | 311,221 | 250,025 |
| core: root `export *` | 234,371 | 87,764 | 76,612 |
| core: root + every component entry | 957,480 | 332,597 | 274,524 |
| `createAgent` + `agentTools` (`@ui-sdk/web/agent`) | 65,957 | 24,882 | 22,554 |
| CSS `layer.css` (minified) | 1,119 | 466 | 348 |
| CSS `web.css`, the optional default look (minified) | 66,089 | 10,244 | 8,904 |

- **Tree-shaking works.** An unused import emits nothing, and single named imports from the root pull 2–34 modules, not the root's 112. **[measured]**
- **The upstream budgets are lower than these numbers.** Upstream's `pnpm size` bundles from source, splits code reached through `import()` into `(lazy)` rows, and keeps only the up-front chunk ([tests/README.md "Bundle size"][size-readme]). Re-run here with esbuild `splitting`, web/tabs is still 30,972 gzip up front, against a 21,476 budget. The rest of the gap was not traced **[unverified]**. For a single-file Page, the unsplit numbers above are what ships.
- **No built-in CSS is required.** Components "render no styles of their own" ([SKILL.md][skill]). `@ui-sdk/web` injects one `<style>` with the `display` rules of the elements it defines (section 4).

## 4. Web Components binding

- **Light DOM, no shadow root.** `<ui-tabs>` has `shadowRoot: null`. The ARIA and state attributes land on the author's own elements. For Tabs, the native `<button>` inside `<ui-tabs-tab>` gets `role="tab"`, `aria-selected`, `tabindex`, `aria-controls`, `data-slot="tabs-tab"` and `data-selected`, and the wrapper gets `role="none"` ([`web-tabs-markup.mjs`](ui-sdk/web-tabs-markup.mjs)). **[measured]**
- **Injected CSS.** One `<style id="ui-sdk-web-N">` holds `@layer ui-sdk { :where(ui-tabs:not([hidden]), …) { display: block } … }`, plus `:where([data-slot][hidden]:not([hidden="until-found"])) { display: none !important }`. In a shadow root it is adopted as a constructed stylesheet instead ([`define-element.ts`][define-element]). Every rule sits in the `ui-sdk` layer at zero specificity, and the optional `layer.css` declares that layer first, "so app styles and utilities win" (beta.24 changelog). **[measured]** **[doc]**
- **Styling hooks.** The documented hooks are `data-slot`, state attributes (`data-open`, `data-selected`, `data-orientation`, `data-activation-direction`, …) and per-component CSS custom properties (for example `--toast-duration`, `--carousel-page-height`), plus a `class` attribute written by the author, which is kept (`class="x"` survived). The rule is "Never inline styles for state, and never generated ids" ([SKILL.md][skill]). **[doc]** **[measured]**
- **Element count.** Each slot is its own element. Tabs is `ui-tabs`, `ui-tabs-list`, `ui-tabs-tab`, `ui-tabs-indicator` and `ui-tabs-panel`. **[doc]**
- **CDN loader.** `https://ui-sdk.dev/web@<version>.js` is a 1,420-byte loader that "defines each component the first time its tags appear" ([web.md][webmd]). It fetches code over the network, so it is not self-contained. **[doc]** **[measured]**
- **Size per element:** see the `@ui-sdk/web` column in section 3.

## 5. Native-platform overlap

| Need | UI SDK mechanism | Source |
|---|---|---|
| Tabs roving focus | JavaScript `createRovingFocus`, one tab stop in primitive state, arrows, Home and End, RTL. | [`roving-focus.ts`][roving] |
| Dialog | Not `<dialog>`. The content is an element with `role="dialog"`/`"alertdialog"`, put in the top layer with `popover="manual"` + `showPopover()`. Focus trap, page `inert`, scroll lock and focus return are JavaScript ([`modal.ts`][modal]). Docs: "the content opens in the top layer, traps focus and makes the page inert." | [`popup.ts` L1232][popup], [dialog docs][dialog-doc] |
| Menu, Tooltip, Popover | `createPopup` with presets, in the top layer through `popover="manual"`. Light dismiss, Escape and hover intent are JavaScript. The only `popover` value set anywhere in core or web is `"manual"` (4 call sites). | [`create-popup.ts`][create-popup], [`popup.ts`][popup] |
| Toast | Region `role="region"` (only while it has toasts), announcements through a separate `aria-live` region helper, and the stack in the top layer through `popover="manual"`. | [`toast-parts.ts`][toast-parts], [`announce.ts`][announce], [`toast-api.ts` L516][toast-api] |
| Positioning | CSS anchor positioning (`position-anchor`, `position-try-fallbacks`, `position-visibility`) when `CSS.supports` passes, the anchor shares the popup's root node, the viewport is unzoomed and the popup has no transition. Otherwise a JavaScript placer (`computePlacement`, about 1,100 lines with flip and `ResizeObserver`). | [`anchoring.ts`][anchoring], [`position.ts`][position] |

**[doc]** (source read). No browser-support or Baseline statement was found in the docs or README **[unverified]**. Feature detection guards `showPopover` and anchor positioning (`platform.ts`, `anchoring.ts`).

## 6. "Agents work the controls directly"

- **Mechanism.** A JavaScript bridge created in the page: `createAgent({ allow })` from `@ui-sdk/<framework>/agent` ([agents docs][agents], [agent-ready.md][agent-ready]). It has three methods:
  - `snapshot()` lists components with `ref`, `component`, `label`, `value`, `items` and `actions`.
  - `act({ steps: [{ ref, action, args }] })` calls component API methods such as `setValue`, `setOpen` and `press`.
  - `query({ text, within, kind })` finds components and items.
  The model reaches them one of two ways: the app forwards its own model's tool calls (`agentTools` exports their names, descriptions and JSON Schemas), or `registerTools(agent, { allow })` hands them to the browser through WebMCP (`document.modelContext.registerTool`, a no-op where it is missing). Nothing is put on `window` by the library. The benchmark app does `Object.assign(window, { __agent: createAgent(), … })` itself ([`benchmarks/agent/src/main.ts`][bench-main]). **[doc]**
- **Beyond ARIA.** The snapshot is built from registered primitive instances, not from the accessibility tree. "`snapshot()` lists only ui-sdk components": a plain `<button>` or bare `<input>` is invisible ([agent-ready.md][agent-ready]). It adds things an ARIA snapshot lacks:
  - the action vocabulary per component;
  - items behind closed tabs, collapsed sections and other pagination pages (the beta.17 changelog), found by label;
  - changes that run through the component's change callback with `details.source === "agent"` and can be cancelled;
  - permission markers `data-agent-confirm`, `data-agent-secret` and `data-agent-hidden`.

  It finds controls by accessible name, so names still matter. In the VanJS proof the bridge also saw the VanJS-rendered Tabs (`"label":"Sections"`, three items) and `act` changed `van.state`. **[doc]** **[measured]**
- **The claim.** The homepage ([ui-sdk.dev][home]) says: "They read the page and work the controls directly, without screenshots. That makes them more than twice as fast, at less than half the cost." That sentence landed in `0ab1102a` "feat(docs): launch homepage" on 2026-11-09. **[doc]**
- **The benchmark** ([`benchmarks/agent/README.md`][bench], [agents docs][agents]) was added 2026-11-15 (`16501822`) and updated 2026-11-24 (`cede51f3`). It uses one project-settings screen (3 tabs, 24 member rows with menus, a confirm dialog, an accordion of switches) and one task, run three times per row with Sonnet through Claude Code. Every run was correct. The baseline is "browser tools" that "follow the Playwright MCP server's: a snapshot of the accessibility tree with refs", so the comparison is ARIA snapshot plus clicks against the bridge, not screenshots. The harness and screens are published and runnable (`pnpm --filter agent-benchmark bench`). **[doc]**

| Run date | Library / tools (React) | Tool calls | Text read | Time | Tokens | Cost |
|---|---|---|---|---|---|---|
| 2026-11-15 | Base UI, browser | 17 | 41.0k | 53 s | 291.7k | $0.139 |
| 2026-11-15 | ui-sdk, browser | 17 | 41.3k | 56 s | 294.1k | $0.140 |
| 2026-11-15 | ui-sdk, agent bridge | 7 | 7.0k | 31 s | 69.5k | $0.044 |
| 2026-11-24 | Base UI, browser | 17 | 41.0k | 56 s | 291.1k | $0.138 |
| 2026-11-24 | ui-sdk, browser | 17 | 41.3k | 59 s | 293.8k | $0.140 |
| 2026-11-24 | ui-sdk, agent bridge | 2 | 2.3k | 13 s | 21.8k | $0.021 |

Vue and Svelte rows are similar (the agent bridge took 13 s and cost $0.021–0.022 against 53–54 s and $0.117–0.122 for Reka UI and Bits UI). With browser tools, ui-sdk costs the same as the other libraries ("the difference comes from the agent tools"). No independent replication was found **[unverified]**.

## 7. The skill

- **Install:** `npx skills@latest add vercel-labs/ui --skill ui-sdk`. It lives at [`packages/core/skills/ui-sdk`][skill] and ships inside the `@ui-sdk/core` tarball. **[doc]**
- **Size.** 83,910 bytes in 9 files, roughly 21k tokens at 4 bytes per token. Per file: `SKILL.md` 7.1 KB, then `build-interface` 15.0, `agent-ready` 12.6, `create-component` 12.1, `testing` 9.9, `patterns` 9.5, `styles` 8.0, `web-components` 5.0 and `report-a-bug` 4.8 KB. **[measured]**
- **Structure.** Plain Markdown with YAML front matter. `SKILL.md` routes along two paths (build from components, or build a missing component), and both end with "agent-ready" and "test". Rules include "Import from entries", "Style from state" and "Don't hand-roll what we ship". It also tells the agent to offer to file upstream bug reports. **[doc]**
- **Framework focus.** The prose is framework-neutral, with tables per framework. Code fences: 21 `ts`, 3 `tsx`, 2 `html`. Mentions: React 38, Web components 18, Vue 13, Solid 13, Svelte 11, Angular 0 (the description lists React, Vue, Svelte, Solid and web components). The required agent test is React plus Testing Library and Vitest in jsdom. **[measured]**
- **Docs it points to.** The skill sends the agent to `node_modules/@ui-sdk/<framework>/docs/llms.txt`, then per-component pages. The `@ui-sdk/web/docs` Markdown totals 3.1 MB, its `llms.txt` 78 KB and `core.md` 809 KB ("search it by heading"). `https://ui-sdk.dev/web.md` (77.5 KB) is the single-file web-components context for no-build pages. **[measured]** **[doc]**

## 8. Repo health

| Metric | Value |
|---|---|
| Created | 2026-10-26 (first commit `6fed0d1c` "feat: init") |
| Stars / forks | 9,057 / 330 |
| Issues | 235 open, 711 closed |
| Open PRs | 35 |
| Commits on `main` | 1,293. Weekly: 169, 157, 149, 242, 252, 198, 125 (ISO weeks 44–50) |
| Contributors (GitHub API) | 7, including 3 bots. `shadcn` has 1,130 commits, `benjamincanac` 96, `shuding` 40, `ctate` 1 |
| Latest push | 2026-12-14 |
| GitHub Releases | 123, all marked pre-release, one per package per version (for example `@ui-sdk/web@0.1.0-beta.25`) |
| Status | "UI SDK is currently in beta. The framework, APIs, documentation, and behavior may change before general availability." ([README][readme]) The launch post calls it beta. The word "experimental" is used only for individual exports. |

**[measured]** via `gh` and `git log` on 2026-12-15.

## Not answered

- Why upstream's web/tabs budget (21.5 KB gzip) is lower than the 30.4–31.0 KB measured here.
- Whether the 8-line VanJS glue holds up in a real browser, or for popup-based primitives (Dialog, Menu, Tooltip) that need `present()` handling. Only Tabs was tried, in happy-dom.
- What a Playwright ARIA snapshot of the same UI shows, side by side with `agent.snapshot()`. Not run.
- The browser support matrix. None was found.
- Why core shows 2.4 M weekly downloads.

## Sources

[repo]: https://github.com/vercel-labs/ui/tree/21c25165af8272747d029c06a98a1269ea0db729
[readme]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/README.md
[home]: https://ui-sdk.dev/
[agents]: https://ui-sdk.dev/docs/agents
[releasing]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/contributing/releasing.md
[changeset]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/.changeset/config.json
[changelog]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/CHANGELOG.md
[code-md]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/contributing/code.md
[render-doc]: https://ui-sdk.dev/docs/core/kernel/render-a-primitive
[ptypes]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/foundation/kernel/primitive-types.ts
[roving]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/foundation/focus/roving-focus.ts
[renderer]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/renderer.ts
[mount]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/testing/mount.ts
[budget]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/size-budget.json
[size-readme]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/tests/README.md#bundle-size
[skill]: https://github.com/vercel-labs/ui/tree/21c25165af8272747d029c06a98a1269ea0db729/packages/core/skills/ui-sdk
[agent-ready]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/skills/ui-sdk/references/agent-ready.md
[define-element]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/web/src/define-element.ts
[webmd]: https://ui-sdk.dev/web.md
[modal]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/foundation/popups/modal.ts
[popup]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/foundation/popups/popup.ts#L1232
[create-popup]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/foundation/popups/create-popup.ts
[dialog-doc]: https://ui-sdk.dev/docs/web-components/components/dialog
[toast-parts]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/components/toast/toast-parts.ts
[toast-api]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/components/toast/toast-api.ts#L516
[announce]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/foundation/platform/announce.ts
[anchoring]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/foundation/platform/anchoring.ts
[position]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/packages/core/src/foundation/platform/position.ts
[bench]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/benchmarks/agent/README.md
[bench-main]: https://github.com/vercel-labs/ui/blob/21c25165af8272747d029c06a98a1269ea0db729/benchmarks/agent/src/main.ts

- Repo at `21c25165`: <https://github.com/vercel-labs/ui/tree/21c25165af8272747d029c06a98a1269ea0db729>
- Homepage: <https://ui-sdk.dev/>. Agents docs: <https://ui-sdk.dev/docs/agents>. Single-file web docs: <https://ui-sdk.dev/web.md>
- npm: `npm view @ui-sdk/<name>` and `https://api.npmjs.org/downloads/point/last-week/@ui-sdk/<name>`, read 2026-12-15
- Source files are linked inline above, all pinned to `21c25165`
