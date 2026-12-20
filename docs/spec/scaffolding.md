# Scaffolding

## Purpose

`pnpm create solofold <dir>` turns an empty folder into a **Project** that builds one Page, installs it and proves it works by running check. This file also defines how every command detects the Project's package manager.

## Interface

- **Entry:** `pnpm create solofold <dir>`. `create-solofold` only forwards to `solofold init` of its own version ([packaging.md](packaging.md)).
- **`solofold init <dir> [--allow-non-pnpm]`:**
  - `<dir>` is required. `.` is allowed, and a folder that doesn't exist is created.
  - `--allow-non-pnpm` is the only flag.
  - There are no prompts.
- **Exit codes:**
  - **0:** OK.
  - **1:** refused, nothing written: `<dir>` missing, folder not empty, or a package manager other than pnpm without `--allow-non-pnpm`.
  - **2:** anything that fails after writing starts: the install, a check crash, or a check FAIL, which on the starter means a broken toolchain.

## Behavior

### Project

One Project builds exactly one Page, `src/page.tsx` → `dist/page.html`. A second Page is a second Project.

### Refusals

- **`<dir>` missing:** `init` prints the usage and exits 1.
- **Folder not empty:** the folder may hold only dot entries that `init` doesn't write itself, such as `.git`, `.claude/` and `.DS_Store`. Otherwise `init` lists the offending entries, writes nothing and exits 1.
- **Package manager other than pnpm:** see [Package manager](#package-manager).

### Files written

- **`package.json`:**
  - `name`: the folder's name, lowercased, with characters npm rejects replaced by `-`
  - `"private": true` and `"type": "module"`
  - `"solofold": "^<init's own version>"` as a devDependency. On `0.x` that's pnpm's default caret, which allows only patches, and patches are non-breaking ([packaging.md](packaging.md)). The lockfile makes installs reproducible.
  - scripts `"build": "solofold build"` and `"check": "solofold check"`
  - `"browserslist": ["baseline widely available"]`, written out so the override is visible
- **`tsconfig.json`:** only `{ "extends": "solofold/tsconfig" }`.
- **`index.html`:** `<html lang="en">`, a `charset` meta, a `viewport` meta and `<title>New Page</title>`.
- **`src/page.tsx`:** `export default () => <main><h1>New Page</h1></main>`, with no state, no CSS Module and no demo.
- **`.gitignore`:** `node_modules/`, `dist/` and `.solofold/`.
- **`AGENTS.md`** with the managed block, and **`CLAUDE.md`** containing `@AGENTS.md` ([companion.md](companion.md)).

`init` writes no `engines`, `packageManager` or `"solofold": { "libraries" }` key, runs no `git init`, and writes no README or `pnpm-workspace.yaml`.

### Steps

1. Write the files.
2. Install, with the package manager `init` runs under.
3. Run `check`. This fetches chrome-headless-shell if it's missing ([check.md](check.md)), generates `.solofold/types/` and the Library index the block links to, and proves the environment works.
4. Print check's verdict, then `Next: read AGENTS.md, then edit src/page.tsx.`

On exit 2, the output lists every path `init` may have written: its own files, `node_modules/`, the lockfile and `.solofold/`. The Author removes them. There's no rollback and no recovery command.

### Package manager

- **Supported:** only pnpm.
- **At `init`:** the manager is detected from `npm_config_user_agent`. Under any other manager, and without `--allow-non-pnpm`, `init` warns that Solofold is developed with pnpm in mind, writes nothing and exits 1. The message gives two exact commands to rerun:
  - the pnpm one, e.g. `pnpm create solofold my-page`
  - the same manager's command with `--allow-non-pnpm`, including `--` where that manager needs it, e.g. `npm create solofold my-page -- --allow-non-pnpm`
- **Every later command** detects the manager from the lockfile:
  - With several lockfiles, `pnpm-lock.yaml` wins, then npm's, yarn's and bun's, in that order.
  - With no lockfile, the manager is pnpm.
  - Later commands never repeat the warning.
- **Uses of the detected manager:**
  - Runtime output spells commands for it ([diagnostics.md](diagnostics.md)).
  - The `AGENTS.md` block spells commands for it ([companion.md](companion.md)).
  - `solofold add` installs npm dependencies with it ([library.md](library.md)).
  - Under any manager but pnpm, toolchain failures end with the pnpm note ([diagnostics.md](diagnostics.md)).
- **No other special cases:** nothing for yarn Plug'n'Play or any other manager.

### Eval

The eval scaffolds each greenfield Trial with `init` before the session starts ([eval.md](eval.md)).

## Diagnostics

None.

## Acceptance criteria

- **SCAF-1 (M1)** `pnpm create solofold my-page` in an empty parent creates `my-page/` with exactly the files under [Files written](#files-written), plus `node_modules/`, `pnpm-lock.yaml` and `.solofold/`, and exits 0.
- **SCAF-2 (M1)** The output ends with check's verdict line followed by `Next: read AGENTS.md, then edit src/page.tsx.`
- **SCAF-3 (M1)** `package.json` has the folder-derived `name`, `"private": true`, `"type": "module"`, `"solofold": "^<version>"` in `devDependencies`, the `build` and `check` scripts and `"browserslist": ["baseline widely available"]`, and no `engines` or `packageManager`.
- **SCAF-4 (M1)** A folder named `My Page!` yields a `name` that npm accepts, lowercased, with each rejected character replaced by `-`.
- **SCAF-5 (M1)** `init .` in an empty folder scaffolds in place. `init new-dir` creates `new-dir/`.
- **SCAF-6 (M1)** `init` with no `<dir>` prints the usage and exits 1.
- **SCAF-7 (M1)** In a folder holding only `.git` and `.DS_Store`, `init` succeeds. In a folder holding `notes.txt`, it names `notes.txt`, writes nothing and exits 1.
- **SCAF-8 (M1)** Run as `npm create solofold my-page`, `init` writes nothing, exits 1 and prints both `pnpm create solofold my-page` and `npm create solofold my-page -- --allow-non-pnpm`.
- **SCAF-9 (M1)** With `--allow-non-pnpm` under npm, `init` installs with npm, and the `AGENTS.md` block spells commands for npm.
- **SCAF-10 (M1)** With both `pnpm-lock.yaml` and `package-lock.json` present, commands detect pnpm. With only `package-lock.json`, npm. With no lockfile, pnpm. No command after `init` prints the pnpm warning.
- **SCAF-11 (M1)** When the install fails after files are written, `init` exits 2 and lists every path it may have written.
- **SCAF-12 (M1)** `init` never prompts, even when stdin is a TTY.
- **SCAF-13 (M1)** Solofold's CI scaffolds a fresh Project under pnpm, and its `check` reports 0 errors and 0 warnings.

## Known limits

- Exit 2 leaves the written files in place. The Author removes them by hand.
- Managers other than pnpm are unsupported beyond what `--allow-non-pnpm` enables, and nothing handles yarn Plug'n'Play.
- One Project builds one Page. Several Pages need several Projects.

## Decided in

- [Project scaffolding: what a fresh project contains and how the Author starts one](https://github.com/abduelhamit/solofold/issues/19)
- [Toolchain versioning and upgrades](https://github.com/abduelhamit/solofold/issues/21): the `^<version>` pin and the lockstep `create-solofold`
