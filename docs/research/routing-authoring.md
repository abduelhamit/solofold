# Routing authoring: do Authors produce working in-page routing on `file://`?

Facts for deciding whether Solofold documents a hash-routing pattern, ships a `route` helper, or neither. No recommendations. Background on `file://` (path `pushState` throws, hash changes work): [in-page-routing-and-state-persistence.md](in-page-routing-and-state-persistence.md) §3.

## Setup

- Harness: [`prototypes/routing/`](../../prototypes/routing/), copied from `prototype/authoring-format` (`run.mjs`, `report.mjs`, `grade.sh`, fixture). One headless Claude Code 2.1.332 session per (model, arm, trial) in a fresh copy of the arm, outside the repo. Same Bash allowlist and the same system-prompt line that tells the Author a denied command means only that command was refused. Each session's `pnpm build` calls that actually ran are counted from the transcript.
- Models: `claude-sonnet-5-5`, `claude-haiku-5-5`. 5 trials per model and arm.
- Task, identical across arms ([`tasks/recipes.md`](../../prototypes/routing/tasks/recipes.md)): a recipe box with a nav bar ("Recipes", "Settings"), a list view, one view per hardcoded recipe (3), and a settings view. In user terms: "Each view has its own address: copying the address … and opening it in a new tab opens that same view directly", "The browser's Back button returns to the previous view", and "People open the built Page by double-clicking the HTML file, not from a web server". The prompt doesn't mention hash, `pushState`, `file://` or routers.
- Arms, all based on `van-jsx` (VanJS 1.6 + TSX):
  - `none`: the `van-jsx` template unchanged. `docs/reference.md` is 5,141 B.
  - `pattern`: plus a "Routing" section (`route = van.state(location.hash.slice(1) || "/")`, `hashchange`, `<a href="#/settings">`, `location.hash = …`, `#/` prefix, "never call `history.pushState` with a path"). Reference is 5,851 B. AGENTS.md gains: "Route with the hash (`#/…`); `pushState` to another path throws on `file://`, as do npm path routers."
  - `helper`: ships [`lib/route.ts`](../../prototypes/routing/arms/helper/lib/route.ts) as `solofold/route` (vite alias + tsconfig `paths`). It's 10 lines: a `State<string>` synced two-way with `location.hash`. The reference gains a same-shape "Routing" section (5,790 B), and AGENTS.md gets the same trap line.
- Hidden grader ([`grader/recipes.spec.ts`](../../prototypes/routing/grader/recipes.spec.ts)): Playwright 1.64.1 Chromium. It loads the built `dist/index.html` via `file://` and is mechanism-agnostic. Any `pageerror` or console error in any tab of the context fails the test. Test 1 clicks links to reach all 5 views and asserts exactly one `h1` with the view's name plus the view's content (an ingredient `li`, the recipe links, or the "Metric units" checkbox). It records `page.url()` after each click, requires 5 distinct URLs, and opens each URL in a new tab, asserting the same view. Test 2 goes list → Pancakes → Settings, then `goBack()` twice, asserting Pancakes and then the list.
- Grader validation ([`grader/solutions/`](../../prototypes/routing/grader/solutions/)): `hash` (inline hash pattern) and `query-pushstate` (`history.pushState(null, "", "?view=…")` + `popstate`) pass both tests. `path-pushstate` (`pushState` to `/settings`) fails both: `SecurityError` page errors, and the view never changes. `no-routing` (in-memory state) fails both: all 5 recorded URLs are identical, and Back leaves the Page.
- Supplementary batch `recipes-nocue`: `none` arm, same prompt minus the double-click sentence, 5 × 2 models.
- Results: [`results/report.md`](../../prototypes/routing/results/report.md), [`results/runs.jsonl`](../../prototypes/routing/results/runs.jsonl), [`results/nocue-report.md`](../../prototypes/routing/results/nocue-report.md), [`results/nocue-runs.jsonl`](../../prototypes/routing/results/nocue-runs.jsonl). Each run's `src/`, transcript and build log are in [`results/runs-artifacts.tar.gz`](../../prototypes/routing/results/runs-artifacts.tar.gz). Total Author cost for 40 runs: $2.39.

## Results

Every one of the 40 sessions ran `pnpm build` at least once (one ran it twice). No Author changed `package.json`, `vite.config.ts`, `tsconfig.json`, `AGENTS.md` or `lib/route.ts`. Mechanism is classified from the Author's `src/` with comments stripped: `hash` = `location.hash` / `hashchange` / `href="#…"`, `pushState` = `history.pushState|replaceState`.

| Arm | n | pass@1 | Wilson 95% CI | Sonnet pass@1 (CI) | Haiku pass@1 (CI) | Mechanism | npm router added | Median raw Page | $/run (Sonnet / Haiku) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `none` | 10 | 10/10 | 72–100% | 5/5 (57–100%) | 5/5 (57–100%) | hash 9, hash + `replaceState("#/recipes")` 1, pushState 0, none 0 | 0 | 5.4 KB | 0.07 (0.13 / 0.01) |
| `pattern` | 10 | 10/10 | 72–100% | 5/5 (57–100%) | 5/5 (57–100%) | hash 10 | 0 | 5.2 KB | 0.06 (0.11 / 0.01) |
| `helper` | 10 | 10/10 | 72–100% | 5/5 (57–100%) | 5/5 (57–100%) | hash 10, all import `solofold/route` | 0 | 5.3 KB | 0.06 (0.11 / 0.01) |
| `none`, no double-click sentence | 10 | 10/10 | 72–100% | 5/5 (57–100%) | 5/5 (57–100%) | hash 10 | 0 | 5.4 KB | 0.05 (0.10 / 0.01) |

- Pooled over the three main arms, 30/30 pass (Wilson 89–100%). The `none` arm, with and without the cue, is 20/20 (84–100%).
- Route shape: all 40 runs use `#/`-prefixed routes (`#/`, `#/recipes`, `#/settings`, `#/recipes/<slug>`, one Haiku run `#/recipe/<slug>`). All navigate with `<a href="#/…">`. None of the 10 `helper` runs assigns `route.val`, so the helper's hash-writing direction was never exercised.
- Author tokens (mean, incl. cache reads): `none` 272k, `pattern` 282k, `helper` 268k. Output tokens: 5.95k, 5.31k, 4.18k. Turns: 11.4, 11.1, 10.5.
- Stated reasons, `none` arm: all 10 Authors with the cue name `file://` or the double-click as the reason for hash routing, in prose or in a code comment. Examples: Haiku, "I'll use hash routing (`#/recipes/pancakes`) because `pushState` on a `file://` page is unreliable". Sonnet, `// Hash routing: works when opened from file:// (no server needed).` Without the cue, the reasons cite the template instead: Sonnet, "works from a single self-contained file"; Haiku, "Hashes survive copy-paste into a new tab, and Back…". AGENTS.md in every arm says the project "builds one self-contained HTML Page".

## Failure causes

None: 0 of 40 runs failed a check. Representative passing code, paths inside `runs-artifacts.tar.gz`:

- Unguided, Sonnet, `claude-sonnet-5-5__none__recipes__3/src/App.tsx`:

  ```tsx
  // Hash routing: works when opened from file:// (no server needed).
  const route = van.state(location.hash.replace(/^#\/?/, ""));
  window.addEventListener("hashchange", () => {
    route.val = location.hash.replace(/^#\/?/, "");
  });
  ```

- The only `pushState`-family call, unguided Haiku, `claude-haiku-5-5__none__recipes__5/src/router.ts`. It's hash-only (allowed on `file://`), guarded, and runs only when the hash is empty:

  ```ts
  if (location.hash === "") {
    try {
      history.replaceState(null, "", "#/recipes");
    } catch {
      // Some file:// contexts refuse replaceState; the Recipes view still shows by default.
    }
  }
  ```

## Limits

- Ceiling effect: with 0 failures, the arms can't be told apart on pass@1. n = 10 per arm gives a CI lower bound of 72% (57% per model × arm). Size and cost differences between arms are within run-to-run noise (5.2–5.4 KB, $0.06–0.07).
- One small task: 5 views, 3 hardcoded slugs, no query parameters, no nested state that must survive navigation. The prompt names both requirements (own address, Back) in user terms. A prompt that leaves them unstated, where an Author might switch views on in-memory state, wasn't tested.
- The `file://` cue wasn't fully removed. The no-cue batch drops only the prompt sentence. Every arm's AGENTS.md still says "one self-contained HTML Page", which no-cue Authors cite. No arm had a template without that line.
- "npm router added = 0" holds by construction: AGENTS.md says "You have no browser and no network. Don't add dependencies.", and Bash allows only `pnpm build` and read-only tools. Whether Authors reach for `vanjs-routing` or similar when installs are possible wasn't measured.
- The grader is Chromium-only (path `pushState` also throws in WebKit and stock Firefox, per the earlier doc). It doesn't check Forward, reload, `#id` anchor collisions, or `srcdoc` / sandboxed-iframe hosting, where `pushState("#/x")` throws and `location.hash` works (earlier doc §3).
- Mechanism classification uses regex over `src/`. A comment mentioning `pushState` (`claude-haiku-5-5/none/recipes/1`) was a false positive before comments were stripped. All `pushState` hits were checked by hand.
- 3 Sonnet sessions (`none/2`, `helper/3`, `helper/5`) had one denied `ls -a <absolute path>`. Each then continued, built and passed.
