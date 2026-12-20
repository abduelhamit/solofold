# One `solofold` package with exact-pinned internals

Solofold ships as a single npm package, `solofold`, that holds the CLI, `solofold/ui`, the JSX adapter, the VanJS typings, `solofold/tsconfig`, the bundled docs and the table that maps diagnostic codes to doc anchors. A Project lists only `solofold`. `create-solofold` is released in lockstep with the same version number and exact-depends on that `solofold`, so `pnpm create solofold@<version>` scaffolds with exactly that toolchain. Inside `solofold`, every dependency is pinned exactly, among them Vite, TypeScript, Lightning CSS, `vanjs-core`, `playwright-core`, sharp, SVGO, `mini-svg-data-uri`, subset-font, axe-core, ESLint with `eslint-plugin-baseline-js` and `@eslint/css`, and the browserslist and Baseline data.

We chose this because Solofold's surfaces are checked against each other in CI, and both splitting them and floating their dependencies would turn those checks into a compatibility matrix:

- **The design system compiles under the owned VanJS typings,** which must match the `vanjs-core` they replace.
- **Every `see:` and `read:` anchor exists in the shipped docs,** and every doc example type-checks against the shipped API.
- **Diagnostics depend on each tool's exact text.** Solofold parses tsc's piped output and looks up `fix:` lines by code plus message pattern, so a minor release of a tool can break the parser or the lookup.
- **`baseline widely available` moves whenever its data moves.** With the data pinned, a Page's target changes only when the Project upgrades `solofold`, not on a fresh `pnpm install`.

## Considered Options

- **Separate packages** (for example `@solofold/ui` next to the CLI): `solofold/ui` could release on its own schedule, but any combination of versions could then be installed, and the cross-checks above would hold only for the combination CI happened to test.
- **Caret ranges for the tools:** upstream fixes would arrive without a Solofold release, but so would changed diagnostics, a moved browser target and typings that no longer match the runtime, with nothing in Solofold's CI having seen them.

## Consequences

- An upstream fix, including a security fix in a tool, reaches Projects only through a Solofold release.
- Semver covers the whole package. Solofold stays on `0.x` through v0, and a breaking change bumps the minor version. Breaking means a change to what Author source, scripts or Library entries rely on: the `page.tsx` contract, `solofold/ui` exports, props and variants, token names, asset queries, the Library entry, Theme and provenance header formats, CLI commands, flags and exit codes, VanJS runtime semantics, and any change after which previously passing source fails `build` or `check`. Diagnostic wording and codes, new warnings, doc content and anchors, and Page bytes are not part of the contract.
- `solofold` declares `"engines": { "node": "^22.12.0 || ^24.11.0 || >=26.13.0" }`: Vite 8's floor on Node 22, and the first LTS release of each later line. CI tests the floor and the latest release of each line. Raising a floor or dropping a line is breaking.
- Splitting `solofold/ui` out later would break the import in every Page and Library component.
