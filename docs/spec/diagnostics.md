# Diagnostics

## Purpose

Every Solofold command prints the same compiler-style diagnostics under Markdown section headings, written for an agent. This file also covers the VanJS trap detectors, which turn three VanJS traps into a type error or a build warning.

## Interface

- **Stdout:** all output, crashes excepted. It starts with the verdict line.
- **Stderr:** only crashes (exit 2).
- **`.solofold/<command>/report.md`:** the full report, written by every command. A multi-word command joins its words with `-`, so `library sync` writes `.solofold/library-sync/report.md`, clear of the Library index in `.solofold/library/`.
- **Code-to-anchor table:** shipped in the `solofold` package. It maps each code (plus a message pattern, for third-party codes) to a `fix:` template and a doc anchor.
- **VanJS typings:** shipped in the `solofold` package and swapped in for `vanjs-core`'s own through `paths` in Solofold's base tsconfig.

## Behavior

### Per-diagnostic shape

```
src/Counter.tsx:8:12 warning van/static-read: `count.val` is read once here and won't update.
  fix: bind the state: `{count}` or `{() => count.val}`
  see: node_modules/solofold/docs/state.md#reads-run-once
```

- **First line:** `<location> <severity> <code>: <cause>`.
- **`fix:`** only when the edit is concrete.
- **Pointer, always last:**
  - `see: <path>#<anchor>` beside a `fix:`, as optional background.
  - `read: <path>#<anchor>` when there is no `fix:`, because the doc is the next action.
  - Pointers target only the docs shipped in `node_modules/solofold/docs/`, never the web.
- **No code frames.**
- **Plain labels,** not bold: the label word carries the meaning, and asterisks add tokens and complicate grep.

### Location

- **Source:** `file:line:col`, 1-based, normalized across tools.
- **Page findings:** `page <role> "<name>" (<axe selector>)`.
  - On a route other than the initial view: `page #/<route> <role> "<name>"`.
  - A smoke error adds the action that caused it: `after click button "Delete"`.
- **Without a source line:**
  - Library commands give the copy's path or the Library reference (`src/components/Button/`, `~team/Button`).
  - Asset query errors point at the import specifier, found by searching the importer.
  - Prerender "still pending" errors name the request URL or the timer.
  - A `hydrate` snapshot mismatch is located at `page`, with the diff in a file.

### Codes

- Every error and warning has exactly one code.
- Third-party codes are kept: `TS2322`, `axe/color-contrast`, `baseline/Promise.try`.
- Solofold's own codes are namespaced and kebab-case: `sf/…` and `van/…`. Each is owned by one area file, which lists it under **Diagnostics**.
- Anchors stay human-chosen doc headings. The code-to-anchor table, not the code's spelling, drives the pointers.
- Info (size, network, artifact paths, the `AGENTS.md` block rewrite notice) is summary text with no code.
- Codes and wording are not part of the semver contract ([packaging.md](packaging.md)), but a renamed code is noted in `CHANGELOG.md`, because the eval compares codes across runs.

### Third-party text

- **Verbatim.** Solofold reshapes each tool's diagnostic into the shape above and adds `fix:` and pointer lines, looked up by code plus message pattern. It never rewrites a tool's sentence.
- axe's remote `helpUrl` is dropped.
- **tsc:**
  - Solofold parses the CLI's plain piped output (`file(line,col): error TSxxxx: msg` plus indented elaboration). It doesn't use the TypeScript 7 API, which is unstable.
  - An elaboration chain of 3 lines or fewer is kept whole. A longer one keeps its top line and its last line, which names the real mismatch, with `…` between them.
- **Vite** reports only its first bundler error. tsc runs in parallel and reports every type error.
  - A bundler error that tsc also reports at the same location (mainly an unresolved import, `TS2307`) is dropped.
  - An unresolved bare import that remains becomes `sf/unresolved-import`, with ``fix: `pnpm add <pkg>` `` spelled for the Project's package manager.

### Order, dedupe and caps

1. The verdict line comes first.
2. Errors, then warnings, then info.
3. Within a severity: source locations by file, then line, then Page findings in document order.
4. **Dedupe:** diagnostics with the same code and message collapse into one, marked `(×N)`, with the first 3 locations. An axe finding on the same element in light and dark is one diagnostic, marked `light and dark`.
5. **Cap:** 10 per severity on stdout, counted after dedupe, then `+N more in <report path>`. This applies to every command.

The list is flat, with no grouping by file.

### Output

- **Verdict line, always, on success too:** `<command>: OK|FAIL <n> errors, <m> warnings`.
- **Markdown section headings** (`## Errors`, `## Warnings`, `## Network`, `## Files`, …). Severity stays on each line, so a line grepped from the report stands alone. Solofold-owned text puts code in backticks.
- **Crashes** go to stderr. Check's crash line: `check: CRASH <reason>. The Page was not tested. Rerun <check command>; if it crashes again, stop and report this output.`
- **No ANSI color, spinners or progress lines,** even on a TTY.
- **Full report:** every command writes `.solofold/<command>/report.md`. Stdout names it only when something was cut.

### Commands spelled for the package manager

- Runtime output spells commands for the Project's detected package manager ([scaffolding.md](scaffolding.md)). For pnpm, that's `pnpm build`, `pnpm check` and `pnpm solofold add|outdated|contribute|library sync`.
- Bundled docs name commands as `solofold <cmd>` and never spell an invocation.
- **pnpm note:** under any manager other than pnpm, every toolchain failure ends with `Solofold is developed and tested with pnpm; this failure may come from <manager>.`
  - Toolchain failures are a failed install in `init` or `add`, a check crash, and internal errors.
  - Page errors (type errors, check exit 1) never get the note.

### Wording rules

These are contributor rules for Solofold-owned text:

- The cause is one present-tense sentence naming the Author's own identifiers.
- `fix:` is an imperative and names an edit to the Author's source.
- Guidance is phrased positively.
- A line is at most about 200 characters.

Solofold's CI enforces:

- the line length
- that the pointer comes last
- a code on every error and warning
- that every `see:` and `read:` anchor exists in the shipped docs

### VanJS trap detectors

| Trap | Detector |
|---|---|
| A function child returns `null` or an array | Type error: the JSX adapter's `Child` type is `Node \| Primitive` |
| State mutated in place | Type error: `State<T>.val` is `DeepReadonly<T>` for both get and set, so `todos.val.push(x)` and `todos.val[0].done = true` fail to compile |
| A static `.val` read: a JSX child or prop, or component-body control flow | `van/static-read` build warning |
| `<select value>` | None needed: the JSX adapter sets it as a property ([authoring.md](authoring.md)) |

- **Typings:** Solofold owns the VanJS typings and swaps them in through `paths` in its base tsconfig. They apply wherever `vanjs-core` resolves, npm packages included. `skipLibCheck` keeps those packages' `.d.ts` files quiet.
- **`van/static-read`:** a Solofold Vite plugin walks the AST with Vite's Oxc parser. It runs on `src/`, including copied Library components, and skips `node_modules`, including `solofold/ui`.
- **Design system:** `solofold/ui` must compile under the stricter typings. Solofold's CI enforces this.
- **No VanJS debug build:** it catches only what the types now catch, and it would make check test something other than what ships.
- Prerender runtime errors are source-mapped like check's ([build.md](build.md)).

## Diagnostics

| Code | Severity | Emitted by | When |
|---|---|---|---|
| `sf/unresolved-import` | error | `build` | A bare import that Vite can't resolve and tsc doesn't already report. `fix:` installs the package. |
| `van/static-read` | warning | `build` | A `State`'s `.val` is read once where it should be bound. |

## Acceptance criteria

- **DIAG-1 (M1)** Every error and warning that `build` and `check` print has the first line `<location> <severity> <code>: <cause>`, with an optional `fix:` line, and a `see:` or `read:` line last. `see:` appears only beside a `fix:`, and `read:` only without one.
- **DIAG-2 (M1)** Source locations are `file:line:col`, 1-based, for both tsc and Vite errors.
- **DIAG-3 (M1)** Every pointer resolves to an existing heading in `node_modules/solofold/docs/`. No output contains an `http` URL from axe's `helpUrl`.
- **DIAG-4 (M1)** Output contains no ANSI escape codes, spinners or progress lines, even when stdout is a TTY.
- **DIAG-5 (M1)** Stdout starts with `<command>: OK|FAIL <n> errors, <m> warnings`, on success too, and the counts match the report.
- **DIAG-6 (M1)** Diagnostics are grouped under Markdown section headings, errors before warnings before info, sorted by file then line, then Page findings in document order. Each line carries its own severity.
- **DIAG-7 (M1)** A type error with a 5-line elaboration chain prints its first and last lines with `…` between them. A 3-line chain prints whole. The text of each line matches tsc's verbatim.
- **DIAG-8 (M1)** An import of an uninstalled npm package yields one `sf/unresolved-import` error with ``fix: `pnpm add <pkg>` `` and no duplicate `TS2307` or Vite error at the same location.
- **DIAG-9 (M1)** The same code and message at 15 locations print as one diagnostic marked `(×15)` with 3 locations.
- **DIAG-10 (M1)** With 12 distinct errors, stdout shows 10 followed by `+2 more in .solofold/<command>/report.md`, and the report holds all 12. Without a cut, stdout doesn't name the report.
- **DIAG-11 (M1)** `.solofold/build/report.md` and `.solofold/check/report.md` exist after each run, with every diagnostic.
- **DIAG-12 (M1)** When check crashes, stderr carries the `check: CRASH` line and nothing else, and the exit code is 2.
- **DIAG-13 (M1)** In a Project with a `package-lock.json` and no `pnpm-lock.yaml`, commands in diagnostics are spelled for npm, and a check crash ends with the pnpm note. A type error doesn't get the note.
- **DIAG-14 (M1)** Solofold's CI fails on a Solofold-owned line over the length limit, a pointer that isn't last, an error or warning without a code, or a pointer to a missing anchor.
- **DIAG-15 (M1)** `todos.val.push(x)`, `todos.val[0].done = true`, and a function child returning `null` or an array each fail `tsc` in `src/`. A dependency whose `.d.ts` files import `vanjs-core` adds no type errors of its own.
- **DIAG-16 (M1)** `solofold/ui` compiles under the stricter typings in Solofold's CI.
- **DIAG-17 (M3)** `{count.val}` as a JSX child, `value={count.val}` as a prop and `if (count.val)` in a component body each yield `van/static-read`. The same code in `node_modules` yields nothing.
- **DIAG-18 (M3)** An axe violation on the same element in light and dark prints once, marked `light and dark`.
- **DIAG-19 (M3)** A smoke error is located as `page <role> "<name>" (<selector>) after click <role> "<name>"`. A finding on a route is located as `page #/<route> <role> "<name>"`.
- **DIAG-20 (M3)** An invalid asset query parameter is located at the import specifier in the importing file.
- **DIAG-21 (M5)** A prerender runtime error is located at its source file and line. A prerender that never settles names the pending request URL or timer. A `hydrate` snapshot mismatch is located at `page` and names the diff file.
- **DIAG-22 (M6)** `add`, `outdated` and `contribute` print the verdict line and the same shape, locating findings at the copy's path or the Library reference. `library sync` writes its report to `.solofold/library-sync/report.md`.

## Known limits

- A state value passed to an npm function typed `T[]` needs a copy, because `val` is `DeepReadonly<T>`.
- Vite reports only its first bundler error per build.
- `van/static-read` doesn't look inside `node_modules`, so a static read in an npm package goes unreported.
- There is no machine-readable output mode. Every line carries a code, so tools, the eval included, parse `report.md`.

## Decided in

- [Diagnostic conventions: shape, wording and doc pointers of build and check output](https://github.com/abduelhamit/solofold/issues/18)
- [Project scaffolding: what a fresh project contains and how the Author starts one](https://github.com/abduelhamit/solofold/issues/19): command spelling and the pnpm note
- [In-page routing and state persistence](https://github.com/abduelhamit/solofold/issues/20): route locations
- [Toolchain versioning and upgrades](https://github.com/abduelhamit/solofold/issues/21): codes outside the semver contract
- [ADR 0002: VanJS as the runtime, written in TSX through a Solofold adapter](../adr/0002-vanjs-with-tsx.md)
- [ADR 0005: Companion: bundled docs and an `AGENTS.md` index](../adr/0005-companion-as-bundled-docs.md)
