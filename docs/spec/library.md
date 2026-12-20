# Library

## Purpose

A Library is a personal or team collection of components and Themes, kept in a git repository or a local directory. `solofold add` copies entries into a Project's `src/`, where they become ordinary Page source. `outdated` reports drift and `contribute` writes entries back.

## Interface

### Library layout

```
components/<Name>/<Name>.tsx          one named export <Name>, with a one-line TSDoc
components/<Name>/<Name>.module.css   optional
components/<Name>/<helper>.ts(x)      optional private helpers
themes/<Name>.css                     /** description */ plus one :root block of token overrides
```

There is no manifest, no build step and no registry. The layout and the entry rules are part of the semver contract ([packaging.md](packaging.md)).

### Configuration

- **Personal Libraries:** `~/.config/solofold/libraries.json`, an object mapping `<name>` to a git URL or a path, for every Project on the machine.
- **Team Libraries:** `package.json` → `"solofold": { "libraries": { "<name>": "<git URL or path>" } }`, committed with the Project.
- **`solofold`** is a reserved Library name: the built-in Library of design-system components in the installed `solofold/ui` ([design-system.md](design-system.md)).

### References

| Reference | Means |
|---|---|
| `<Name>` | the component `<Name>`, when exactly one configured Library has it |
| `<lib>/<Name>` | the component in Library `<lib>` |
| `~<lib>/<Name>` | the component in the personal Library `<lib>`, whether or not a team Library shares the name |
| `<lib>/themes/<Name>` | the Theme in Library `<lib>` |
| `solofold/<Name>` | the design-system component, to eject |

### Commands

- `solofold add <ref>…`
- `solofold outdated`
- `solofold contribute <Name> --to <lib>`, and `solofold contribute themes/<Name> --to <lib>` for a Theme
- `solofold library sync`

Runtime output spells them for the Project's package manager, e.g. `pnpm solofold add` ([diagnostics.md](diagnostics.md)). Every command prints the verdict line and the diagnostics shape of [diagnostics.md](diagnostics.md).

**Exit codes**, for all four:

- **0:** no errors. Warnings, `outdated`'s flags included, don't change it.
- **1:** an error, such as a refused, ambiguous or unknown reference, or a failed validation. Nothing is written.
- **2:** a toolchain failure, such as a failed clone or install.

### Generated files

- `.solofold/library/index.md`: one line per entry.
- `.solofold/library/<lib>/<Name>.md`: one entry file per component.

Both are gitignored and never edited.

## Behavior

### Entries

- **Component:** `<Name>.tsx` with a single named export, an optional `<Name>.module.css`, and optional private helper files.
- **Imports:** an entry may import other entries of the same Library, and npm packages.
- **Components only:** free-standing utilities live inside the component that uses them.
- **Metadata,** all derived from source:
  - **Name:** the export.
  - **Description:** the required one-line TSDoc.
  - **Props:** the TypeScript types, through the generator shared with the Companion ([companion.md](companion.md)).
  - **Dependencies:** the imports.
  - **Example:** an optional `@example` TSX snippet, type-checked when the component is contributed.
- **Theme:** `themes/<Name>.css` starts with a one-line `/** description */` and holds one `:root` block that only sets tokens the design system defines ([design-system.md](design-system.md)), with both color schemes written through `light-dark()`.
- Library components use the design system exactly as Page source does.

### Configuration and names

- Solofold merges the personal and team lists. On a name collision, the team Library wins for `<lib>`, and `~<lib>` reaches the personal one.
- Two entries with the same URL are the same Library, not a collision.
- A component is written `<lib>/<Name>` when its name appears in more than one Library.

### Sync

- A git Library is cloned into `~/.cache/solofold/libraries/`, keyed by URL, so Libraries with the same name never share a clone.
- A local-path Library is read in place.
- `library sync` pulls every git Library. `add` clones a Library the first time it's needed.
- `build` never touches the network. It regenerates the index from what's on disk.

### Discovery

- **Index:** `.solofold/library/index.md`, one line per entry: `name | one-line description | entry path`. A shadowed personal entry appears as `~<lib>/<Name>`. Themes appear with the same line shape. There's no size cap in v0.
- **Entry files:** `.solofold/library/<lib>/<Name>.md`, holding the props, the `@example` and the dependencies.
- **Regenerated** by `build` and `library sync`.
- **Pointer:** the Companion's `AGENTS.md` block links the index by its full path ([companion.md](companion.md)).

### Copy-in: `add`

- **Component:** copies the entry to `src/components/<Name>/`, along with every Library entry it imports, directly or indirectly.
- **Theme:** copies it to `src/themes/<Name>.css`. There it's an ordinary Author stylesheet in the `page` layer ([styling.md](styling.md)).
- **Eject:** `add solofold/<Name>` copies exactly one design-system component to `src/components/<Name>/`. Design-system components import each other through `solofold/ui/<Name>` subpaths, so nothing else is copied and nothing ships twice.
- **npm dependencies:** installed when missing, with the Project's package manager ([scaffolding.md](scaffolding.md)).
- **Existing targets:**
  - A named entry whose target (`src/components/<Name>` or `src/themes/<Name>.css`) already exists refuses the whole `add`.
  - An imported entry whose target exists is kept as it is, and reported, when its provenance header names the same Library entry, whatever its hash.
  - An imported entry whose target exists without such a header refuses the whole `add`.
- **Prints** the import line, plus a props summary for a component, so the Author never opens the source.
- **No type-check:** the next `build` checks the copy.
- **Provenance header:** the first line of each copied entry:
  - component: `// from <lib>:components/<Name>#<hash>` in `<Name>.tsx`
  - Theme: `/* from <lib>:themes/<Name>#<hash> */`. Minification strips it, so it costs 0 bytes.

  The hash is a short content hash of the entry's files, covering their relative paths and bytes, excluding the header line. It doesn't depend on git, so it works for every Library.
- **Ownership:** from then on the copy is Page source. The Author edits it freely. The build treats it like any Author file, putting a component's CSS in the `components` layer ([styling.md](styling.md)).

### Staleness: `outdated`

- **Scope:** every file under `src/` that has a provenance header, ejected design-system components and Themes included.
- **Flags,** each copy getting every flag that applies:
  - **stale:** the entry as it is in the Library now hashes differently from the header. For an ejected component, the Library is the installed `solofold/ui`, so an upgrade that changed the component makes the copy stale.
  - **modified:** the copy, header excluded, hashes differently from the header.
  - **unknown:** the Library isn't configured, or the entry no longer exists in it.
- Both stale and modified are reported, because an update means deleting the copy and running `add` again, which discards local edits.
- **Offline:** no git history and no network. It compares against the clone from the last `sync`, or the local directory, and prints how old the clone is.
- Neither `build` nor `check` runs it.

### Contributing back: `contribute`

- **Validation** of a component:
  - exactly one named export
  - the one-line TSDoc
  - strict `tsc` passes, `@example` included
  - every import is an npm package or a component that maps to an entry of the target Library
- **Validation** of a Theme: the description line, and only tokens the design system defines.
- **Writing:** copies the entry into the Library without the header, overwriting an existing entry. If the Library is a git working copy, it makes one local commit. A plain directory just gets the files. It never pushes.
- **Trigger:** the Author contributes only when the human asks, or when the Project's `AGENTS.md`, outside the managed block, says to.

### Code from another `solofold` version

- Neither the provenance header nor the Library entry carries a version stamp.
- A component that uses a renamed prop or a removed export fails tsc at its own file and line, like Author code, whether the entry was written under an older or a newer `solofold`.
- An ejected component's `solofold/ui/<Name>` imports of sibling components follow an upgrade, and tsc reports any break.
- **Themes** are the one silent case: a Theme that sets a renamed token just stops applying. So `build` checks every file whose provenance header says `themes/` with `contribute`'s token check, and warns `sf/unknown-token` ([build.md](build.md)).

## Diagnostics

| Code | Severity | Emitted by | When |
|---|---|---|---|
| `sf/ambiguous-entry` | error | `add` | `<Name>` exists in more than one Library. `fix:` names the qualified references. |
| `sf/unknown-entry` | error | `add`, `contribute` | The reference names no configured Library or no entry in it. |
| `sf/entry-exists` | error | `add` | A named entry's target already exists in `src/`, or an imported entry's target exists without a header naming that entry. |
| `sf/entry-exports` | error | `contribute` | The component file doesn't have exactly one named export. |
| `sf/entry-description` | error | `contribute` | The one-line TSDoc or the Theme's description line is missing. |
| `sf/entry-import` | error | `contribute` | An import is neither an npm package nor an entry of the target Library. |
| `sf/stale` | warning | `outdated` | The Library's entry changed since the copy. |
| `sf/modified` | warning | `outdated` | The copy changed since it was added. |
| `sf/unknown-library` | warning | `outdated` | The copy's Library isn't configured, or its entry is gone. |

Type errors in a contributed component keep their tsc codes. `contribute` rejects a Theme that sets a token the design system doesn't define with `sf/unknown-token`, as an error. The code and its build warning are owned by [build.md](build.md).

## Acceptance criteria

- **LIB-1 (M6)** With a team Library in `package.json` and a personal one in `~/.config/solofold/libraries.json`, both under the name `ui` and both with `Button`, `add ui/Button` takes the team entry and `add ~ui/Button` the personal one.
- **LIB-2 (M6)** Two configured names with the same URL count as one Library: its entries are not ambiguous with each other.
- **LIB-3 (M6)** `add Card`, where `Card` imports `Button` from the same Library and the npm package `clsx`, copies both to `src/components/`, installs `clsx` with the detected manager, and prints the import line and a props summary for `Card`.
- **LIB-4 (M6)** Each copied `.tsx` starts with `// from <lib>:components/<Name>#<hash>`. The hash is the same for a git Library and for the same files in a plain directory.
- **LIB-5 (M6)** `add` refuses with `sf/entry-exists` when `src/components/<Name>` already exists, and writes nothing.
- **LIB-6 (M6)** `add Button` with `Button` in two Libraries fails with `sf/ambiguous-entry`, naming both qualified references.
- **LIB-7 (M6)** `add <lib>/themes/Ocean` writes `src/themes/Ocean.css` starting with `/* from <lib>:themes/Ocean#<hash> */` and prints the import line. The built Page doesn't contain the header.
- **LIB-8 (M6)** `add solofold/Dialog` copies only `Dialog` into `src/components/Dialog/`. After the Page imports the copy, the build contains `Dialog`'s code once.
- **LIB-9 (M6)** `build` with no network access regenerates `.solofold/library/index.md` and one entry file per component from the clones on disk. Index lines have the shape `name | one-line description | entry path`, and a shadowed personal entry appears as `~<lib>/<Name>`.
- **LIB-10 (M6)** `add` of an entry in a git Library that was never cloned clones it into `~/.cache/solofold/libraries/`. Two Libraries with the same name and different URLs get separate clones.
- **LIB-11 (M6)** `library sync` pulls every git Library and regenerates the index.
- **LIB-12 (M6)** After the Library's entry changes, `outdated` flags the copy `sf/stale`. After the copy is edited, `sf/modified`. With both, both. With its Library removed from configuration, `sf/unknown-library`.
- **LIB-13 (M6)** `outdated` runs with no network access and prints how old each clone is.
- **LIB-14 (M6)** After an upgrade that changed `solofold/ui`'s `Dialog`, `outdated` flags an ejected `Dialog` copy as stale.
- **LIB-15 (M6)** `contribute Card --to team` with two named exports fails with `sf/entry-exports`, without the TSDoc with `sf/entry-description`, with a type error in its `@example` with the tsc code, and with an import of a local file outside the Library with `sf/entry-import`. Nothing is written.
- **LIB-16 (M6)** A valid `contribute` writes the entry without the header, overwriting an existing one. In a git working copy, it makes exactly one commit and doesn't push. In a plain directory, it makes no commit.
- **LIB-17 (M6)** `contribute themes/Ocean --to team` fails with `sf/unknown-token` when the Theme sets `--brand`.
- **LIB-18 (M6)** A copied component that uses a prop removed from `solofold/ui` fails `build` with a tsc error at the copy's file and line.
- **LIB-19 (M6)** With `src/components/Button/` added earlier from the same Library and edited since, `add Card` copies only `Card`, keeps `Button` unchanged and reports it as kept. With a hand-written `src/components/Button/` without a header, `add Card` fails with `sf/entry-exists` and writes nothing.
- **LIB-20 (M6)** `outdated` exits 0 with stale and modified copies. `add` of an unknown entry exits 1. `add` of an entry whose git Library can't be cloned exits 2.

## Known limits

- An update means deleting the copy and running `add` again, which discards the Author's edits. See [Updating copied Library components](README.md#updating-copied-library-components).
- The provenance header records a hash, not the original content, so it can't support a three-way merge.
- The index has no size cap.
- A Library can't hold anything a git repository can't, such as prebuilt artifacts.
- Free-standing utilities can't be shared as entries; they live inside the component that uses them.
- A Theme that sets a renamed token is caught only for files with a `themes/` provenance header.

## Decided in

- [Library: storage, discovery and copy-in](https://github.com/abduelhamit/solofold/issues/9)
- [Design system: tokens and base components](https://github.com/abduelhamit/solofold/issues/16): Themes, ejecting `solofold/<Name>`
- [Project scaffolding: what a fresh project contains and how the Author starts one](https://github.com/abduelhamit/solofold/issues/19): installs with the detected manager
- [Toolchain versioning and upgrades](https://github.com/abduelhamit/solofold/issues/21): code from another version, `sf/unknown-token`, stale ejected components
- [ADR 0006: Libraries are plain git repositories](../adr/0006-libraries-as-git-repos.md)
