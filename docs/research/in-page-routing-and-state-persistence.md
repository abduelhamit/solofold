# In-page routing and state persistence on `file://`, in sandboxed iframes, and in VanJS

Facts for deciding whether Solofold ships a hash-router helper and a `localStorage`-backed state helper. No recommendations.

## Method

- Measured with Playwright 1.64.1 in its bundled engines: **Chromium 156.0.8078.4**, **Firefox 157.0**, **WebKit 27.2** (macOS). Script: [`measure.cjs`](in-page-routing-and-state-persistence/measure.cjs), raw output: [`results.txt`](in-page-routing-and-state-persistence/results.txt). "measured: Cr/Fx/Wk" below means these builds.
- Playwright's Firefox sets `security.fileuri.strict_origin_policy = false` (in `playwright.cfg` and in `playwright-core`'s default prefs), while stock Firefox ships `true` ([StaticPrefList.yaml](https://hg.mozilla.org/mozilla-central/file/tip/modules/libpref/init/StaticPrefList.yaml)). Firefox was therefore run three times: Playwright default, pref pinned `true` (= stock Firefox), pref pinned `false`. Playwright's Chromium passes no file-access flags. Playwright's WebKit is a patched WebKit build, not Safari.
- Real Safari (macOS/iOS) and stock Chrome were not measured.

## 1. `localStorage` / `sessionStorage` on `file://`

Availability: in all engines `window.localStorage` and `window.sessionStorage` are objects, and `getItem`/`setItem` work. Nothing throws (measured: Cr/Fx/Wk). `self.origin` is `"null"` everywhere; `location.origin` is `"file://"` in Cr/Wk and `"null"` in Fx.

Scoping. `a/page.html` writes `todos`; the other pages then read it.

| Reader | Chromium | WebKit | Firefox, stock pref (`strict_origin_policy=true`) | Firefox, Playwright pref (`false`) |
| --- | --- | --- | --- | --- |
| `localStorage`, same file, new tab | shared | shared | shared | shared |
| `localStorage`, other file, same dir | **shared** | **shared** | not shared | **shared** |
| `localStorage`, other dir (`b/nested/page.html`) | **shared** | **shared** | not shared | **shared** |
| `sessionStorage`, same tab, other file, same dir | shared | shared | shared | shared |
| `sessionStorage`, same tab, other dir | shared | shared | not shared | not shared |
| `sessionStorage`, new tab | not shared | not shared | not shared | not shared |

So in Chromium and WebKit, every `file://` page in a profile shares one `localStorage`. In stock Firefox it is per file. Two Pages that both use the key `todos` overwrite each other in Cr/Wk.

Sources on real browsers:

- **Chrome**: `localStorage` ignores the file path, "one of the oldest active security bugs in Chromium… any HTML file loaded from an `file:///` can read or overwrite the `localStorage` data from any other `file:///`-loaded page" ([Eric Lawrence, 2019](https://textslashplain.com/2019/10/09/navigating-to-file-urls/)). Blink commits all `file://` URLs as one `file://` origin ([crbug 40545529](https://issues.chromium.org/issues/40545529), as quoted in search results; the page needs sign-in). Matches the measurement.
- **Firefox**: the pref defaults to `true` ([StaticPrefList.yaml](https://hg.mozilla.org/mozilla-central/file/tip/modules/libpref/init/StaticPrefList.yaml)). `false` means all files share one origin ([bug 1286798](https://bugzilla.mozilla.org/show_bug.cgi?id=1286798)). [Bug 1730535](https://bugzilla.mozilla.org/show_bug.cgi?id=1730535) (open) proposes removing the pref and always requiring unique origins. Older notes say Firefox scopes per directory ([bug 507361](https://bugzilla.mozilla.org/show_bug.cgi?id=507361), [whatwg/html#3099](https://github.com/whatwg/html/issues/3099)). Firefox 157 measured per file, not per directory, for `localStorage`. `sessionStorage` behaved per directory.
- **Safari / WebKit**: historically "All file URLs inhabit the same origin" for `localStorage` ([WebKit bug 20701](https://bugs.webkit.org/show_bug.cgi?id=20701)). Later, `file://` storage access was gated on universal access in WebCore, which broke embedders ([WebKit bug 156651](https://bugs.webkit.org/show_bug.cgi?id=156651), GTK). whatwg/html#3099 has conflicting reports: Safari "blocks `localStorage` for all `file:` URLs" vs. "Safari looks to have a global file localStorage". Playwright WebKit measured global. Desktop Safari is unverified.
- **iOS**: no Apple primary source found. Vendor and blog tests say the Quick Look preview (Files app, Mail and Messages attachments) renders HTML and CSS but runs no JavaScript ([convika.com](https://convika.com/guides/open-html-attachment-apple-mail/), [htmlblog.net](https://htmlblog.net/open-html-file-on-iphone/)). Secondary sources only.
- **Spec / MDN**: the URL spec leaves the `file:` origin implementation-defined, and [whatwg/html#3099](https://github.com/whatwg/html/issues/3099) ("Define behavior for `file://` documents' origin") is still open. [MDN `localStorage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) says `file:` behavior is "undefined and may vary among different browsers" and that browsers "seem" to give each `file:` URL its own store. That second claim contradicts the Cr/Wk measurement.

## 2. `localStorage` in sandboxed iframes

The host page was served from both `file://` and `http://localhost`. In each frame: `"localStorage" in window`, `typeof localStorage`, then property access, `getItem`, `setItem`.

| Frame | Cr | Fx | Wk |
| --- | --- | --- | --- |
| `sandbox="allow-scripts"` + `srcdoc` | **throws `SecurityError` on property access** | same | same |
| `sandbox="allow-scripts"` + `src` | throws on property access | same | same |
| `sandbox="allow-scripts allow-same-origin"` + `src` | works | works | works |
| no sandbox, `srcdoc` | works (parent's storage) | works | works |

- The throw happens on reading `window.localStorage` (and `sessionStorage`). `getItem` is never reached. `typeof localStorage` also throws. `"localStorage" in window` returns `true` without throwing (measured: Cr/Fx/Wk).
- Spec: the getter "Throws a `SecurityError` DOMException if the Document's origin is an opaque origin" ([HTML §12.2](https://html.spec.whatwg.org/multipage/webstorage.html)). "If key's origin is an opaque origin, then return failure" ([Storage §obtain a storage key](https://storage.spec.whatwg.org/)).
- In a `file://` host, an `allow-same-origin` frame and a non-sandboxed `srcdoc` frame see the top-level `file://` store (they read `todos` written by `a/page.html` in Cr/Wk and in Fx with the pref `false`).

## 3. History API on `file://`

`pushState` from `file:///…/routes/page.html`:

| Target URL | Cr | Fx stock (`true`) | Fx Playwright (`false`) | Wk |
| --- | --- | --- | --- | --- |
| `#/x` (hash only) | ok | ok | ok | ok |
| `?q=1` (query only) | ok | ok | ok | ok |
| `other.html` (other file name) | **`SecurityError`** | **`SecurityError`** | ok | **`SecurityError`** |
| `page.html#/y`, absolute same URL + hash | ok | ok | ok | ok |

- Spec: for `file:` the URL may be rewritten only if the path is unchanged: "If targetURL and documentURL differ in their path component, then return false" ([HTML, can have its URL rewritten](https://html.spec.whatwg.org/multipage/nav-history-apis.html#can-have-its-url-rewritten)). Query and fragment may differ.
- `pushState` fires neither `hashchange` nor `popstate` (all engines).
- `location.hash = '#/x'` and clicking `<a href="#/clicked">` each fire **`popstate` then `hashchange`** (all engines). Back fires `popstate` + `hashchange` with an empty hash.
- **`srcdoc` frames (sandboxed or not, on file:// and http://)**: `history.pushState(null, "", "#/x")` throws `SecurityError` in all engines. The relative URL resolves against the parent's base URL ([fallback base URL](https://html.spec.whatwg.org/multipage/urls-and-fetching.html#fallback-base-url)), so it differs from `about:srcdoc`. WebKit's message reads "change session history URL from about:srcdoc to file:///…/host.html#/x". Passing the absolute `location.href.split("#")[0] + "#/y"` works, and `location.hash = "#/z"` works and fires `hashchange` in all engines.
- Edge case: in a `sandbox="allow-scripts"` frame with a **`file://` `src`**, `location.hash = …` did not take effect and fired no `hashchange` in Cr/Wk, and threw `TypeError` in Fx. Over `http://` it works.

## 4. Playwright `page.goto` with a hash (`file://`)

| | Cr | Fx | Wk |
| --- | --- | --- | --- |
| `goto(page.html#/settings)`: `location.hash` read by the first inline script | `#/settings` | `#/settings` | `#/settings` |
| Then `goto(page.html#/other)`: reloaded? | no (same document) | no | no |
| Events fired by that `goto` | `popstate`, `hashchange` | same | same |
| Response returned by that `goto` | `null` (~1–2 ms) | `null` | `null` |
| Then `goto` with the **same** URL + hash again | no reload, one extra `popstate`, no `hashchange` | no reload, no events | **full reload** (new document, non-null response) |

So a checker that visits routes by `goto` with only the hash changing gets a same-document navigation (state kept, `hashchange` fired, `null` response) in all three engines. Re-visiting the identical URL behaves differently per engine.

## 5. VanJS ecosystem

- **VanJS core** has no router and no storage helper. The [home page](https://vanjs.org/) lists "SPA, client-side routing" as a capability. Routing appears only in **Community Add-ons**.
- **VanX** ([vanjs.org/x](https://vanjs.org/x), `vanjs-ext` 0.6.4, last modified on npm 2026-11-01, ~1.3 kB gzip per the docs) exports `reactive`, `calc`, `stateFields`, `raw`, `noreactive`, `list`, `replace`, `compact`. It has **no router and no persistence helper**. Persistence is shown only as a docs pattern: `vanX.reactive(JSON.parse(localStorage.getItem("items") ?? "{}"))` plus `van.derive(() => localStorage.setItem("appState", JSON.stringify(vanX.compact(items))))`. `vanX.compact` exists "for serialization" (removes array holes). The example is unguarded: no try/catch, no namespacing.

Routing add-ons listed on vanjs.org. Sizes are the package entry file minified with esbuild 0.x, `vanjs-core` external, gzip -9:

| Add-on | npm | Version, last publish | Mechanism | min / gzip |
| --- | --- | --- | --- | --- |
| [vanjs-router](https://github.com/iuroc/vanjs-router) (README in Chinese) | `vanjs-router` | 2.1.4, 2025-04-14 | **hash** (`location.hash`, `hashchange`, routes `#/name/args`) | 1,412 B / 687 B |
| [VanJS Routing](https://github.com/kwameopareasiedu/vanjs-routing) | `vanjs-routing` | 1.1.4, 2024-12-20 | History API (`pushState`, `location.pathname`) | 2,153 B / 1,069 B |
| [Van Cone](https://medium-tech.github.io/van-cone-website/) ("SPA framework") | `van-cone` | 1.0.2, 2025-08-29 | History API (`pushState`) | 3,035 B / 1,471 B |
| [Ufbr](https://github.com/zakarialaoui10/ufbr) | `ufbr` | 1.2.1, 2026-11-26 | file-based, wraps `ziko/router` (`location.pathname`); depends on `ziko@latest` | 364 B / 259 B without `ziko` |
| [Vite Plugin for VanJS](https://github.com/thednp/vite-plugin-vanjs) router | `vite-plugin-vanjs` | 0.3.0, 2026-12-10 | History API, file-based, needs Vite's `virtual:@vanjs/routes` | 12,517 B / 4,915 B |
| [Van-Server](https://github.com/zakarialaoui10/van-server) | (SSR) | n/a | server file-based routing + hydration | not measured |

Only `vanjs-router` is hash-based. The History-API routers navigate by changing the path, which throws `SecurityError` on `file://` in Cr/Wk/stock Fx (§3). No persistence add-on is listed. Also listed: VanJS Form (form state) and vanrx (Redux-style store).

## 6. Author behavior in `prototype/authoring-format` (todo task)

The task required "Todos … persist in `localStorage`". Run sources are in `prototypes/authoring-format/results/runs-artifacts.tar.gz` (arms preact, solid, van, vanilla; 5 trials × claude-haiku-5-5 / claude-sonnet-5-5) and `jsx-runs-artifacts.tar.gz` (van, van-jsx; 5 × 2 models). That makes **60 todo runs**, 30 of them VanJS (20 `van` + 10 `van-jsx`). Script: [`analyze-todo-runs.mjs`](in-page-routing-and-state-persistence/analyze-todo-runs.mjs) (a `getItem`/`setItem`/`JSON.parse` call counts as guarded if it is lexically inside a `try { }` block).

| | All 60 | VanJS 30 |
| --- | --- | --- |
| `getItem` inside try/catch | 60 | 30 |
| `setItem` inside try/catch | 60 | 30 |
| `JSON.parse` unguarded | **0** | 0 |
| Checks parsed value with `Array.isArray` | 60 | 30 |
| Feature-detects storage (`typeof localStorage` / `in window`) | 0 | 0 |
| Key `"todos"` | 58 | 28 |
| Key `"todos.v1"` (versioned, not page-namespaced) | 2 | 2 |
| Key namespaced per page/app | **0** | 0 |
| Failed because of storage | **0** | 0 |

- Only 1 of 60 runs failed (`claude-haiku-5-5/solid/todo/5`, checks "heading and empty state" and "persists … across reload"). The cause is a `<For fallback={<li>Nothing to show</li>}>` that counts as a `listitem`, not storage.
- The grader opens the built Page via `file://` in Chromium and calls `localStorage.clear()` before each test (`grader/todo.spec.ts`, `grader/fixture.ts`). Cross-Page key collisions (§1) were therefore never exercised.
- The Solid arm's reference doc shows an unguarded `localStorage.setItem("key", json)` (`arms/solid/docs/reference.md:92`). Authors still wrapped it.
- Representative VanJS code, `a1/claude-sonnet-5-5__van__todo__1/src/App.ts` (runs-artifacts.tar.gz):

  ```ts
  function load(): Todo[] {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      if (!Array.isArray(raw)) return [];
      // …keeps entries with string text, coerces done
    } catch {
      return [];
    }
  }
  // inside App:
  van.derive(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(todos.val.map(({ text, done }) => ({ text, done }))));
    } catch {
      // storage unavailable
    }
  });
  ```

- `a2/claude-haiku-5-5__van-jsx__todo__4/src/todos.ts` (jsx-runs-artifacts.tar.gz) has the same shape in a separate module: `JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")` inside try/catch, and `van.derive(() => { try { localStorage.setItem(…) } catch { /* keep working in memory */ } })`. All 30 VanJS runs save from a `van.derive` (directly or via a `save(todos.val)` helper). Comments cite "private mode, blocked site data, quota" as the reason for the guard. None mentions `file://` or sandboxing.

## Reproduce

```sh
mkdir /tmp/pw && cd /tmp/pw && npm i playwright@1.64.1   # matches browsers chromium-1248, firefox-1555, webkit-2370
NODE_PATH=/tmp/pw/node_modules node docs/research/in-page-routing-and-state-persistence/measure.cjs
```
