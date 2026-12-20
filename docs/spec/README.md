# Solofold v0 spec

Solofold is a front-end web framework. Through it, an AI agent (the **Author**) produces a complete interactive web page as one self-contained HTML file (the **Page**). This spec defines v0 in enough detail that an agent can start building without making further design decisions. Domain terms are defined in [`GLOSSARY.md`](../../GLOSSARY.md).

## Goals

In priority order:

1. AI-first
2. Flexible
3. Small Page
4. Performant
5. Single static page

## Principles

- The Author is an AI agent with tools (shell, toolchain). Human ergonomics for reading or writing source are not a goal.
- Source syntax stays within formats LLMs already know well. Anything novel must earn its place by a measurable gain in the eval ([eval.md](eval.md)).
- The Author writes strict TypeScript. Types are checked at build and stripped.
- The default target is evergreen browsers (Baseline widely available, no polyfills). The Author may override the target per Page when it knows the reader's browser.
- Fully open: any npm package can be imported and tree-shaken into the Page, and raw DOM and Web APIs are always available.
- Page size: optimize raw bytes, because a single file often travels without transport compression. Also report gzip and brotli sizes.
- A check command (type-check, build, headless load, runtime errors, a11y, size, screenshot) is in scope. Its diagnostics are written for an agent.
- No hard token budget for the framework reference. Exploring it must be token-efficient, through the Companion, which hands the Author exactly what it needs.
- Libraries are personal and team-level. The toolchain copies components in shadcn-style, without the Author having to read them.
- Solofold ships a default design system (tokens, theming, accessible base components), tree-shaken so unused parts cost 0 bytes.
- The toolchain is Node and pnpm. Other package managers need `--allow-non-pnpm` at `init` and are unsupported.

## Authority

- **The spec says *what* to build.** It restates every decision with all amendments applied. Each area file lists its source tickets and ADRs under **Decided in** for provenance only. It never sends the reader there for details.
- **ADRs keep the *why*.** Where the spec and an ADR disagree, the spec wins, and the PR that finds the conflict amends the ADR.
- **Tickets are frozen history.** Once an area file has merged, its source tickets are marked `Superseded` and are no longer amended. Changes go to the spec.
- **Living through `0.x`:** a PR that changes a decision in code also changes the spec.
- **No new decisions in the spec.** An acceptance criterion only restates decided behavior. If writing one needs a new decision, raise it as a question instead of deciding it in the spec.
- **One home per rule.** A rule that spans areas lives in the area that enforces it, and the other areas link to it. For example, `sf/static-routing` lives in `build.md`.

## Areas

| File | ID prefix | Covers |
|---|---|---|
| [packaging.md](packaging.md) | `PKG` | The `solofold` package, pinned internals, semver contract, Node support, upgrading |
| [scaffolding.md](scaffolding.md) | `SCAF` | `create-solofold`: what a fresh Project contains, package manager detection |
| [authoring.md](authoring.md) | `AUTH` | VanJS in TSX, `page.tsx`, render modes, routing and persistence patterns |
| [styling.md](styling.md) | `STYLE` | CSS Modules, Lightning CSS, tokens, layers |
| [build.md](build.md) | `BUILD` | `solofold build`: pipeline, prerender, packing |
| [assets.md](assets.md) | `ASSET` | Images, SVG, fonts and embedded data |
| [check.md](check.md) | `CHECK` | `solofold check`: what it runs and reports |
| [diagnostics.md](diagnostics.md) | `DIAG` | Output format of every command, and the VanJS trap detectors |
| [companion.md](companion.md) | `COMP` | Bundled docs and the `AGENTS.md` block |
| [design-system.md](design-system.md) | `DS` | `solofold/ui`: reset, tokens, Themes, base components |
| [library.md](library.md) | `LIB` | Libraries: storage, discovery, `add`, `outdated`, `contribute` |
| [eval.md](eval.md) | `EVAL` | Tasks, Arms, metrics and decision rules |

### Area file template

Every area file has these sections, in this order:

1. **Purpose:** one or two lines.
2. **Interface:** commands, flags, files, `page.tsx` exports, package entry points, exit codes.
3. **Behavior:** the consolidated decisions.
4. **Diagnostics:** the `sf/*` and other Solofold-owned codes this area emits. Their shape follows [diagnostics.md](diagnostics.md).
5. **Acceptance criteria:** numbered observable checks, each with a stable ID and a milestone tag, e.g. `BUILD-7 (M1)`. IDs are never reused or renumbered. A removed criterion leaves a gap.
6. **Known limits:** limits the decisions already accept. Postponed work goes in [Not in v0](#not-in-v0) instead.
7. **Decided in:** the source tickets and ADRs.

## Milestones

| Milestone | Scope |
|---|---|
| **M1** walking skeleton | Packaging, `create-solofold`, `build` for `client` Pages without packing or asset conversion (assets are inlined as they are), `check` (errors and axe), the diagnostics shape, the `AGENTS.md` block |
| **M2** eval harness | Both baselines, dev and held-out split. It comes this early so that the "earns its place" rule can gate later features. |
| **M3** | The rest of check, assets, styling tree-shaking |
| **M4** | Design system |
| **M5** | `static` and `hydrate` render modes, packing |
| **M6** | Library |

A milestone is done when every criterion tagged with it passes. Area files tag criteria, and this table lists no IDs. A criterion never depends on a later milestone. Turning milestones into implementation issues is part of the hand-off.

## Not in v0

### Deferred

Each entry is work that v0 deliberately leaves out. Area files link here and don't restate entries.

#### Partial hydration

Islands or resumability for `hydrate` Pages.
**Why:** v0 accepts that a `hydrate` Page ships its UI twice: as prerendered HTML and as the code that takes it over.
**Revisit when:** the eval shows real `hydrate` Pages paying meaningfully for it.
Don't build it, and don't add extension points for it.

#### Layout checks in check

Overflow, and clipped or zero-size controls.
**Why:** no tool reports them out of the box, so they would be custom `page.evaluate` checks.
**Revisit when:** visual quality is revisited (see [Visual, design and responsive quality in the eval](#visual-design-and-responsive-quality-in-the-eval)).
Don't build it, and don't add extension points for it.

#### Author-written interaction tests

Playwright specs, written by the Author, that check runs in addition to auto-smoke.
**Why:** auto-smoke is the only interaction coverage in v0.
**Revisit when:** the eval shows auto-smoke missing handler bugs that matter.
Don't build it, and don't add extension points for it.

#### Mobile viewport in check

**Why:** v0 checks one desktop viewport, 1280×720.
**Revisit when:** responsive quality is revisited (see [Visual, design and responsive quality in the eval](#visual-design-and-responsive-quality-in-the-eval)).
Don't build it, and don't add extension points for it.

#### Visual, design and responsive quality in the eval

**Why:** v0 grades only with hidden Playwright tests at one desktop viewport.
**Revisit when:** the design system exists. Pairwise judging is one candidate.
Don't build it, and don't add extension points for it.

#### Second agent harness for the eval

**Why:** v0 runs the eval in a single agent harness ([eval.md](eval.md)). The Companion is delivered through `AGENTS.md`, which works in any agent, so nothing blocks adding another harness later.
**Revisit when:** results need to generalize beyond that one harness.
Don't build it, and don't add extension points for it.

#### Updating copied Library components

An update or merge command for copies made by `solofold add`.
**Why:** v0 has only `solofold outdated`, plus deleting a copy and adding it again. A three-way merge would also need the original version, which the content-hash provenance header doesn't record.
**Revisit when:** Pages keep stale copies that matter.
Don't build it, and don't add extension points for it.

#### Animated AVIF encoder

**Why:** v0 turns animated GIFs into animated WebP, about 5× larger than animated AVIF (244 vs 49 KB on one test GIF), because no AVIF encoder on npm can ship as a dependency.
**Revisit when:** real Pages show it matters. One candidate approach then: Solofold-maintained per-platform packages with a prebuilt `avifenc`.
Don't build it, and don't add extension points for it.

#### npm path routers

Support for routers that use `pushState`.
**Why:** whether Authors reach for one is unmeasured. Check reports the `SecurityError` such a router throws on `file://` when auto-smoke clicks a route link.
**Revisit when:** eval Trials install one.
Don't build it, and don't add extension points for it.

#### Persistence with blocked storage

Loading the Page in a sandboxed iframe, where reading `localStorage` throws.
**Why:** check never does this. The `persistence.md` doc covers it with `try`/`catch`.
**Revisit when:** Pages break when embedded.
Don't build it, and don't add extension points for it.

#### Node DOM shim for prerender

Prerendering in linkedom, happy-dom or jsdom instead of chrome-headless-shell.
**Why:** a shim needs no 200 MB binary, but anything it lacks, such as `matchMedia`, `localStorage` or layout, breaks with errors that don't match the browser's ([ADR 0004](../adr/0004-prerender-in-headless-chromium.md)).
**Revisit when:** build time or the binary's size becomes a problem.
Don't build it, and don't add extension points for it.

#### Import-attribute asset types

Writing asset queries as import attributes (`import src from "./a.jpg" with { w: "800" }`), typed by a fixed set of declarations instead of one generated declaration per query.
**Why:** TypeScript 7.1, stable since 2026-12-17, can type them: `` declare module "*" with { w: `${number}` } `` covers every width and rejects `w: "wide"`. But Vite drops import attributes from project source before any plugin sees them ([vitejs/vite#14674](https://github.com/vitejs/vite/issues/14674)). Asset query parameters are in the semver contract ([packaging.md](packaging.md)), so the switch is a breaking minor.
**Revisit when:** Vite keeps import attributes through its asset pipeline ([vitejs/vite#24475](https://github.com/vitejs/vite/issues/24475)).
Don't build it, and don't add extension points for it.

### Out of scope

Outside Solofold altogether. No Revisit trigger.

- Human ergonomics for reading or writing source. The Author is an AI agent.
- Text-only Authors that cannot run tools.
- Multi-page apps and routing across documents. In-page routing is in scope.
- SSR and server runtimes, and any backend or data layer beyond `fetch`.
- A public component marketplace or ecosystem.
- Making Pages operable by the reader's AI agents (WebMCP tools, in-page agent bridges). That concerns the Page's reader, not how the Author produces the Page.
