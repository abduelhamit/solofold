# The design system is imported; Libraries are copied in

A Page uses the design system's base components by importing them from the installed package (`import { Button, Field } from "solofold/ui"`), not by copying them into `src/` the way Library components are. The package ships them as TSX and `.module.css` source in the `components/<Name>/` layout of [ADR 0006](0006-libraries-as-git-repos.md), and each Page's build compiles them like Author code. We chose this because:

- **Unused parts cost 0 bytes anyway.** Tree-shaking, per-class CSS shaking and the token purge already apply to imported source, so copy-in saves no bytes.
- **The Author reads nothing.** It imports by name, and the Companion's generated entries give it the props. A copy would put design-system source in every project for the Author to wade through.
- **The `ds` layer stays meaningful.** The build puts CSS resolved from inside `solofold/ui` in the `ds` layer, below `vendor`, `components` and `page`. Copied CSS would land in `components` and lose that ordering.
- **Upgrades come with the toolchain**, with no `outdated` noise from dozens of copied base components.

Flexibility comes from overriding tokens (themes), from the `class` and other props every component passes to its root element, and from layer order: Author styles always beat the design system's.

## Considered Options

- **Copy-in, shadcn-style, like Library components:** the Author could edit everything. But every project would carry the source, the design system and the Library would become indistinguishable, and the `ds` layer would be lost.
- **A prebuilt JS/CSS bundle in the package:** would skip per-class shaking, the token purge and lowering for the Page's `browserslist` target.

## Consequences

- `solofold` is a reserved built-in Library name. `solofold add solofold/<Name>` ejects one component into `src/` for deep changes. From then on it is Author code in the `components` layer, and `outdated` tracks it against the installed package.
- Design-system components follow the Library entry rules: one named export, a one-line TSDoc, no shared utility modules. They import each other through `solofold/ui/<Name>` subpaths, so ejecting copies exactly one component and nothing ships twice.
- Every Page's source depends on the `solofold/ui` API, so a change to a component's exports, props or variants is a breaking change under [ADR 0008](0008-one-package-with-exact-pinned-internals.md) and bumps the minor version. After an upgrade, tsc reports the break at its file and line in Page source and in copied Library components, and `solofold outdated` flags ejected components as stale.
