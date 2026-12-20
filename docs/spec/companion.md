# Companion

## Purpose

The Companion gives the Author the framework and Library knowledge it needs at minimal token cost. It has no running process: it is Markdown docs bundled in the `solofold` package, plus a managed block in the Project's `AGENTS.md` that points to them.

## Interface

- **Docs:** `node_modules/solofold/docs/*.md`, one topic per file.
- **Design-system component entries:** generated, shipped pre-generated in the package, with a design-system docs index ([design-system.md](design-system.md)).
- **Library index:** `.solofold/library/index.md` ([library.md](library.md)).
- **`AGENTS.md` block:** a Solofold block between markers, in the Project's `AGENTS.md`. Its opening marker records the version that wrote it: `<!-- solofold 0.4.2 -->`.
- **`CLAUDE.md`:** one line, `@AGENTS.md`, because Claude Code reads `AGENTS.md` only when no `CLAUDE.md` exists.

There is no skill, MCP server, docs CLI or hook in v0.

## Behavior

### The `AGENTS.md` block

- **Written** by `init` ([scaffolding.md](scaffolding.md)), with `CLAUDE.md`.
- **Rewritten** by every `solofold build` when it is out of date. Everything outside the markers is left alone. There's no opt-out in v0. A rewrite that changes the version stamp prints the upgrade notice ([packaging.md](packaging.md)).
- **Version stamp:** the opening marker records the `solofold` version that wrote the block. It is committed with the Project, so it survives a fresh clone, unlike `.solofold/`.
- **Contents:**
  - One directive: read the linked doc before using a Solofold or VanJS API.
  - The commands `build` and `check`, spelled for the Project's package manager ([scaffolding.md](scaffolding.md)). Under pnpm that's `pnpm build` and `pnpm check`, because a bare `solofold` isn't on `PATH`.
  - The done criterion: "A Page is done when `solofold check` prints OK and each warning is fixed or intended."
  - The known VanJS traps, one line each: plain reads and component bodies run once; state is replaced, not mutated; a function child returns one `Node` or primitive. `<select value>` isn't listed, because the JSX adapter fixes it ([authoring.md](authoring.md)).
  - One design-system line: use `solofold/ui` for controls, dialogs and tabs before writing your own, with the full path to the design-system docs index ([design-system.md](design-system.md)).
  - The Library commands `add`, `outdated`, `contribute` and `library sync`, spelled for the package manager, and the full path of the Library index ([library.md](library.md)).
  - The docs index: one line per doc, with its full path and keywords, pipe-delimited, in the shape of Vercel's Next.js docs index. Paths are full (`node_modules/solofold/docs/…`), because `node_modules` is gitignored and ripgrep-based search tools skip it.
- **Size:** at most 4 KB, because it loads on every turn. Solofold's CI enforces the cap.

### Docs

- **Layout:** one topic per file, each about 2 KB at most. Headings are the anchors that diagnostics point to.
- **Anchors** must resolve within a version. They may change between versions, because the docs, the block and every pointer come from the same installed package ([packaging.md](packaging.md)).
- **Scope:**
  - VanJS 1.6 and the TSX adapter
  - Solofold conventions: the `page.tsx` shape, render modes, `pack`, CSS Modules, layers and tokens, the `index.html` shell, `?worker&inline`, `?raw` and `?url`
  - the toolchain, and what its diagnostics mean
  - pitfalls
  - the design system, including the Theme recipe: redefine tokens in a global `.css` file
  - upgrading
- **Out of scope:** general TypeScript, DOM, CSS and npm knowledge. Tailwind, CSS-in-JS libraries and UI SDK stay importable from npm but aren't taught.
- **Topics the decisions require** (file names are given where they were decided):

  | Topic | Covers | Milestone |
  |---|---|---|
  | `state.md` | VanJS state, including the anchor `#reads-run-once` | M1 |
  | `page.tsx` and the `index.html` shell | the default export, what the shell holds and what the build injects | M1 |
  | Commands and diagnostics | `build`, `check`, and the codes they emit | M1 |
  | `upgrading.md` | the four upgrade steps ([packaging.md](packaging.md)) | M1 |
  | CSS | CSS Modules, layers, tokens | M3 |
  | Assets | full-resolution images in `src/` sized with `?w=`/`?h=`; `?lossless` and `?inline`; an animated AVIF encoded with `avifenc` passes through untouched; named imports for large JSON; a system fallback in `font-family`; `fontRanges` for input in other scripts | M3 |
  | `routing.md` | hash routes under `#/`, no `pushState`, the `hydrate` deep-link flash | M3 |
  | `persistence.md` | guarded storage access, a validated fallback, saving in `van.derive`, keys prefixed with `<package.json name>:`, the `hydrate` flash | M3 |
  | Design system | components, the Theme recipe, icons from `lucide` on npm | M4 |
  | Render modes | `render`: `client`, `static`, `hydrate`; `pack` | M5 |

  `routing.md`, `persistence.md` and the assets doc are reached through the docs index only, with no trap line in the block.
- **Accuracy:** guides are hand-written. Every code example in them is compiled and type-checked in Solofold's CI, and each trap's example actually runs.
- **Component entries:** for the design system and the Library, entries are generated from each component's TypeScript props and its one-line doc comment, by one generator shared by both. Design-system entries ship pre-generated in the package. Library entries are generated into `.solofold/library/` ([library.md](library.md)).
- **Commands in docs** are named as `solofold <cmd>`, never as a spelled invocation ([diagnostics.md](diagnostics.md)).

### Proactive push

- Diagnostics end with a `see:` or `read:` pointer to a doc anchor. Their shape and the code-to-anchor table are in [diagnostics.md](diagnostics.md).
- Traps the JSX adapter can fix are fixed there instead of documented, starting with setting `<select value>` as a property ([authoring.md](authoring.md)).

### Eval

The Companion's ablation Arms are in [eval.md](eval.md). The delivery works in any agent that reads `AGENTS.md`.

## Diagnostics

None. A block rewrite is info with no code ([diagnostics.md](diagnostics.md)).

## Acceptance criteria

- **COMP-1 (M1)** A fresh Project's `AGENTS.md` holds the block between markers, with the opening marker `<!-- solofold <version> -->`, and `CLAUDE.md` is exactly `@AGENTS.md`.
- **COMP-2 (M1)** The block holds the read-the-docs directive, the `build` and `check` commands spelled for the detected package manager, the done criterion, the three VanJS trap lines and the docs index.
- **COMP-3 (M1)** Every docs index line names a full `node_modules/solofold/docs/` path that exists, plus keywords.
- **COMP-4 (M1)** Solofold's CI fails when the generated block exceeds 4 KB.
- **COMP-5 (M1)** After the Author edits text above and below the block, and deletes a line inside it, `build` restores the block and leaves the text outside the markers byte for byte unchanged.
- **COMP-6 (M1)** A `build` whose block is already current doesn't rewrite `AGENTS.md`.
- **COMP-7 (M1)** Every code example in the docs compiles and type-checks in Solofold's CI, and each trap example runs.
- **COMP-8 (M1)** The M1 topics in [Docs](#docs) exist, including `state.md` with a `#reads-run-once` heading.
- **COMP-9 (M3)** The M3 topics exist, `routing.md` and `persistence.md` among them, each listed in the docs index and with no line of its own in the block's traps.
- **COMP-10 (M4)** The block's design-system line names the full path of the design-system docs index, and that index lists one generated entry per `solofold/ui` component with its props and one-line description.
- **COMP-11 (M4)** The design-system topic exists and covers the Theme recipe and icons from `lucide`.
- **COMP-12 (M5)** The render modes topic exists.
- **COMP-13 (M6)** The block lists `add`, `outdated`, `contribute` and `library sync`, spelled for the package manager, and the full path of `.solofold/library/index.md`.
- **COMP-14 (M6)** A design-system entry and a Library entry for components with the same props have the same shape, because one generator produces both.

## Known limits

- No opt-out from the managed block in v0.
- Doc anchors may change between versions. Pointers resolve because the docs, the block and the diagnostics always come from the same installed package.
- Discovery depends on the agent reading `AGENTS.md`, or `CLAUDE.md` in Claude Code.

## Decided in

- [Companion: what it answers and how it is delivered](https://github.com/abduelhamit/solofold/issues/14)
- [Diagnostic conventions: shape, wording and doc pointers of build and check output](https://github.com/abduelhamit/solofold/issues/18): the done criterion, `read:` pointers
- [Project scaffolding: what a fresh project contains and how the Author starts one](https://github.com/abduelhamit/solofold/issues/19): command spelling in the block
- [In-page routing and state persistence](https://github.com/abduelhamit/solofold/issues/20): `routing.md` and `persistence.md`
- [Toolchain versioning and upgrades](https://github.com/abduelhamit/solofold/issues/21): the version stamp, anchors stable within a version, `upgrading.md`
- [Design system: tokens and base components](https://github.com/abduelhamit/solofold/issues/16): the design-system line, pre-generated entries
- [Asset handling: images, SVG, fonts and embedded data](https://github.com/abduelhamit/solofold/issues/17): the assets doc
- [ADR 0005: Companion: bundled docs and an `AGENTS.md` index](../adr/0005-companion-as-bundled-docs.md)
