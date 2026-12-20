# Packaging

## Purpose

Solofold ships as one npm package, `solofold`, with every tool it uses pinned exactly, plus a lockstep `create-solofold`. This file defines what the package contains, its semver contract, the Node versions it supports and how a Project upgrades it.

## Interface

- **`solofold`:** the only Solofold dependency a Project lists. It contains:
  - the `solofold` CLI (bin `solofold`), with the commands `init` ([scaffolding.md](scaffolding.md)), `build` ([build.md](build.md)), `check` ([check.md](check.md)), and `add`, `outdated`, `contribute` and `library sync` ([library.md](library.md))
  - the JSX adapter, reached through `importSource: "solofold"` ([authoring.md](authoring.md))
  - `solofold/ui` and its `solofold/ui/<Name>` subpaths ([design-system.md](design-system.md))
  - the VanJS typings and the code-to-anchor table ([diagnostics.md](diagnostics.md))
  - `solofold/tsconfig`, the base tsconfig a Project extends ([build.md](build.md))
  - the bundled docs at `node_modules/solofold/docs/` ([companion.md](companion.md))
  - `CHANGELOG.md` at the package root
- **`create-solofold`:** released in lockstep with `solofold`, with the same version number, and exact-depends on that `solofold`. Its bin runs that version's `solofold init` ([scaffolding.md](scaffolding.md)).
- **`engines`:** `"node": "^22.12.0 || ^24.11.0 || >=26.13.0"`.

## Behavior

### Exact pins

Every dependency of `solofold` is pinned to an exact version, for example:

- Vite, TypeScript, Lightning CSS, `vanjs-core`, `playwright-core`, sharp, SVGO, `mini-svg-data-uri`, subset-font, axe-core, ESLint, `eslint-plugin-baseline-js`, `@eslint/css`
- the browserslist and Baseline data

So a Page's target moves only when the Project upgrades `solofold`, never on a fresh install. Upstream fixes, security fixes included, reach Projects only through a Solofold release.

### Semver contract

- **Versioning:** `0.x` through v0, and `1.0` after the eval. A breaking change bumps the minor version. Everything else is a patch.
- **Breaking:**
  - the `page.tsx` contract: default export, `render`, `pack`, `fontRanges`
  - `solofold/ui` exports, props and variant names
  - token names
  - asset query parameters
  - the Library entry, Theme and provenance header formats
  - CLI commands, flags and exit codes
  - VanJS runtime semantics, since `vanjs-core` is pinned
  - any change after which previously passing source fails `build` or `check`, such as stricter typings, a new error code or a new axe error rule
- **Not a contract:**
  - diagnostic wording and codes. A renamed code is still noted in `CHANGELOG.md`, because the eval compares codes across runs ([diagnostics.md](diagnostics.md)).
  - new warnings
  - doc content, paths and anchors, which must resolve only within a version ([companion.md](companion.md))
  - Page bytes
- **`CHANGELOG.md`:** every breaking minor has a heading, e.g. `## 0.4.0` (anchor `#040`), with one migration note per breaking change. A renamed diagnostic code is noted there too.

### Node support

- The floor of each line: `22.12` is Vite 8's floor on 22. `24.11` and `26.13` are the first LTS releases of 24 and 26. No pinned dependency constrains 24 or 26: Vite 8 needs `22.12`, and everything else needs less.
- Solofold's CI tests the floor and the latest release of each line, so every floor is a tested claim.
- A new LTS line joins the matrix at its first LTS release, in a patch release.
- Raising a floor or dropping a line is breaking. The first is 22, at its end of life on 2027-04-30.
- The top range is open-ended.
- How `init` pins `solofold` in a Project is in [scaffolding.md](scaffolding.md).

### Upgrading

There is no upgrade command and there are no codemods in v0. The steps:

1. Upgrade the dependency with the Project's package manager. Under pnpm that's `pnpm up solofold --latest`; crossing a `0.x` minor needs `--latest`.
2. Run check.
3. Fix what tsc reports, guided by `CHANGELOG.md`.
4. Run `outdated` ([library.md](library.md)).

- **`upgrading.md`** in the bundled docs describes these steps in words and, like every doc, names commands without spelling an invocation ([companion.md](companion.md)).
- **What moves with the package:** the docs, the code-to-anchor table and `solofold/ui` change with the installed version. `build` refreshes the `AGENTS.md` block, not a `postinstall` script, because pnpm 10 doesn't run dependency lifecycle scripts by default ([companion.md](companion.md)).
- **Upgrade notice:** a `build` that rewrites a block whose version stamp ([companion.md](companion.md)) differs from the installed version prints one info line, with no code, spelled for the Project's package manager:

  ```
  solofold upgraded 0.3.1 → 0.4.2: read node_modules/solofold/CHANGELOG.md#040, then run pnpm solofold outdated
  ```

  - The anchor is the heading of the first breaking version crossed. When no breaking version is crossed, the `read …` part is dropped.
  - A downgrade says `downgraded`.
  - A block with no stamp gets no notice.
- **Code from another version:** Library entries and Themes carry no version stamp. How they behave after an upgrade, and how `outdated` treats ejected design-system components, is in [library.md](library.md).

## Diagnostics

None. The upgrade notice is info with no code.

## Acceptance criteria

- **PKG-1 (M1)** A fresh Project's `package.json` lists `solofold` and no other Solofold package. The CLI, the JSX runtime, `solofold/tsconfig`, the VanJS typings, the docs and `CHANGELOG.md` all resolve from it.
- **PKG-2 (M1)** Every dependency of `solofold` is declared with an exact version, with no range.
- **PKG-3 (M1)** `create-solofold@X` exact-depends on `solofold@X`, and `pnpm create solofold@X <dir>` scaffolds with `solofold` X.
- **PKG-4 (M1)** `solofold`'s `package.json` declares `"engines": { "node": "^22.12.0 || ^24.11.0 || >=26.13.0" }`.
- **PKG-5 (M1)** Solofold's CI runs the test suite on the floor and the latest release of each supported Node line.
- **PKG-6 (M1)** Solofold's CI fails when a breaking minor has no `CHANGELOG.md` heading.
- **PKG-7 (M6)** A `build` that rewrites a block stamped `0.3.1` under `solofold` 0.4.2, with 0.4.0 breaking, prints `solofold upgraded 0.3.1 → 0.4.2: read node_modules/solofold/CHANGELOG.md#040, then run pnpm solofold outdated` once. The next build prints no notice.
- **PKG-8 (M6)** With no breaking version crossed, the notice drops the `read …` part. A downgrade says `downgraded`. A block without a stamp gets no notice. Under npm, the command is spelled for npm.
- **PKG-9 (M6)** The upgrade notice has no code and doesn't count toward the verdict line's errors or warnings.
- **PKG-10 (M6)** The bundled docs include `upgrading.md`, listed in the docs index, describing the four upgrade steps.

## Known limits

- An upstream fix, a security fix included, reaches Projects only through a Solofold release.
- No automated check proves that a patch release breaks nothing, such as building the last minor's fixture Pages under the new patch. Changelog discipline covers it in v0.
- There is no upgrade command and there are no codemods. The Author fixes what tsc reports.
- Splitting `solofold/ui` into its own package later would break the import in every Page and Library component.

## Decided in

- [Toolchain versioning and upgrades](https://github.com/abduelhamit/solofold/issues/21)
- [ADR 0008: One `solofold` package with exact-pinned internals](../adr/0008-one-package-with-exact-pinned-internals.md)
