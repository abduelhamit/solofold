# Design system

## Purpose

`solofold/ui`: the reset, tokens and accessible base components that Solofold ships for every Page, plus Themes. A Page imports the components in place rather than copying them, and the parts it doesn't use cost 0 bytes.

## Interface

- **`solofold/ui`:** a barrel that exports every component and its compound parts.
- **`solofold/ui/<Name>`:** one subpath per component.
- **Reset and tokens:** always injected by the build, with no import and no opt-out ([build.md](build.md#css)).
- **`solofold add solofold/<Name>`:** ejects one component into `src/`. `solofold` is a reserved built-in Library name. The `add` command is specified in [library.md](library.md).
- **Theme files:**
  - In a Page: a global `.css` file that redefines tokens.
  - Across Projects: a Library Theme, `themes/<Name>.css`, whose format and copy-in are in [library.md](library.md).

The exports, props, variant names and token names are part of the semver contract ([packaging.md](packaging.md)).

## Behavior

### Delivery

- **Source, not prebuilt:** the package ships each component as TSX and `.module.css` in the `components/<Name>/` layout of a Library entry ([library.md](library.md)). Each Page's build compiles them like Author code, so tree-shaking, per-class CSS shaking, the token purge and lowering for the Page's target all apply ([styling.md](styling.md)).
- **Layer:** CSS resolved from inside `solofold/ui` goes in the `ds` layer, below `vendor`, `components` and `page` ([build.md](build.md#css)). Author styles always beat the design system's.
- **Entry rules:** each component follows the Library entry rules: one named export, a one-line TSDoc and no shared utility modules. Components import each other only through `solofold/ui/<Name>` subpaths, so ejecting copies exactly one component and nothing ships twice.
- **Typings:** `solofold/ui` compiles under Solofold's VanJS typings ([diagnostics.md](diagnostics.md#vanjs-trap-detectors)).
- **Eject:** an ejected component is Author code in the `components` layer. It stays frozen across upgrades, and `solofold outdated` flags it stale when the installed package's copy changes ([library.md](library.md)).

### Reset

About 0.5 KB raw, in the `reset` layer:

- `box-sizing`, zero margins, block-level media, and `font: inherit` on form controls
- `color-scheme: light dark`, and the body's background and text color from tokens
- a global `:focus-visible` ring from `--ring`
- `prefers-reduced-motion` handling

There is no classless element styling. The design-system look ships only with the components a Page uses.

### Tokens

Tokens live in the `tokens` layer as custom properties on `:root`. Their names are shadcn's semantic color names and Tailwind v4's scale names, which LLMs already know. Color values are `oklch` inside `light-dark()`.

| Group | Tokens |
|---|---|
| Color | `--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--muted`, `--muted-foreground`, `--accent`, `--accent-foreground`, `--destructive`, `--border`, `--input`, `--ring`, `--chart-1` to `--chart-5` |
| Space | `--spacing: 0.25rem`, used as `calc(var(--spacing) * n)` |
| Type | `--font-sans` and `--font-mono` (system stacks); `--text-xs`, `--text-sm`, `--text-base`, `--text-lg`, `--text-xl`, `--text-2xl`, `--text-3xl`, each with a `--text-*--line-height`; `--font-weight-medium`, `--font-weight-semibold`, `--font-weight-bold` |
| Radius | `--radius`, plus `--radius-sm`, `--radius-md`, `--radius-lg` and `--radius-xl` derived from it |
| Shadow | `--shadow-sm`, `--shadow-md`, `--shadow-lg` |
| Motion | `--ease-in`, `--ease-out`, `--ease-in-out` |

- There is no raw color palette.
- Breakpoints aren't tokens, because custom properties don't work in media queries.
- Unreferenced tokens cost 0 bytes through the token purge ([styling.md](styling.md#unused-styles-cost-0-bytes)).

### Components

**Wrappers over native elements:**

- `Button`, `Input`, `Textarea`, `Select` (native `<select>`), `Checkbox`, `Switch` (`role="switch"`), `Label`
- `Card` with `CardHeader`, `CardTitle`, `CardContent` and `CardFooter`
- `Badge`, `Alert`, `Separator`
- `Table` with its parts

**Behavior components:**

- `Field`: a label, a control, a hint and an error, with their ARIA relationships wired
- `Dialog`: a native `<dialog>`
- `Tabs`: roving tabindex
- `Toast`: a live region
- `Menu` and `Tooltip`: the Popover API

**Not in the design system:** `Combobox`, anything that needs anchor positioning, and date pickers. They belong in Libraries.

**Behavior code** is Solofold's own and native-first. Solofold doesn't integrate UI SDK: its shared kernel alone is 9.2 KB raw, against the 1.5 KB budget per behavior component. UI SDK has no Companion docs, no index entry and no eval Arm. It stays importable like any npm package.

### API conventions

- **Names and props** follow shadcn (`variant`, `size`), with compound parts as named exports.
- **Remaining props** are spread onto the root native element. `class` is merged with the component's own class. VanJS `State` props pass through, so they bind.
- **Variants** are `data-variant` attributes. All of a used component's variants ship.
- **Generated IDs** (`Field`) come from a per-Page counter in render order, so a `hydrate` prerender and the load produce the same IDs. An explicit `id` wins.

A `static` Page ships no JS, so a behavior component can't work in it. Its build fails with `sf/static-behavior` ([build.md](build.md#prerender)).

### Theming

- **In a Page:** the Author redefines tokens in a `:root` block in a global `.css` file. It lands in the `page` layer and beats `tokens`. Both color schemes are set through `light-dark()`. There is no generator and no presets. The Companion documents the recipe.
- **Across Projects:** one Project builds one Page, so a reusable Theme is a Library Theme ([library.md](library.md)). It sets only tokens the design system defines. The build warns `sf/unknown-token` when a copied Theme sets any other token ([build.md](build.md)).
- There is no default Theme per Project in v0.

### Fonts and icons

System font stacks only. There is no icon set. The Companion points to `lucide` on npm. How fonts and SVGs are inlined is in [assets.md](assets.md).

### Size budgets

Solofold's CI builds fixture Pages and checks these raw, minified sizes:

| What | Budget |
|---|---|
| The reset plus the tokens it references | ≤ 0.6 KB |
| A wrapper component's marginal cost, JS and CSS with all variants | ≤ 0.8 KB |
| A behavior component's marginal cost | ≤ 1.5 KB |

## Diagnostics

This area emits no codes of its own. `sf/static-behavior` and `sf/unknown-token` are specified in [build.md](build.md), and `contribute`'s unknown-token check in [library.md](library.md).

## Acceptance criteria

- **DS-1 (M4)** `import { Button } from "solofold/ui"` and `import { Button } from "solofold/ui/Button"` both type-check and build. A Page that imports only `Button` contains no JS or CSS of any other component.
- **DS-2 (M4)** `<Button class={s.wide} disabled={busy} aria-label="Save">` renders a `<button>` that has both its own class and `s.wide`, follows `busy.val` for `disabled`, and carries the `aria-label`.
- **DS-3 (M4)** `<Button variant="destructive">` renders `data-variant="destructive"`. A Page that uses `Button` contains the CSS for all of `Button`'s variants.
- **DS-4 (M4)** In a `Field` with a hint and an error, Playwright's `getByLabel` finds the control by the label text, and the control's accessible description contains the hint and the error.
- **DS-5 (M4)** Two `Field`s without an `id` get distinct generated IDs. An explicit `id` is used as given.
- **DS-6 (M5)** In a `hydrate` Page, every generated ID in the prerendered markup equals the ID at load.
- **DS-7 (M4)** `Dialog` renders a `<dialog>`, `Switch` has `role="switch"`, `Toast` announces through a live region, `Menu` and `Tooltip` use the `popover` attribute, and the arrow keys move focus between `Tabs` with only the active tab in the tab order.
- **DS-8 (M4)** Check reports no axe violations, in light or dark, on a fixture Page that renders every component in every variant.
- **DS-9 (M4)** Solofold's CI fails when the reset plus its tokens exceeds 0.6 KB, a wrapper component's marginal cost exceeds 0.8 KB, or a behavior component's exceeds 1.5 KB, raw and minified.
- **DS-10 (M4)** Every component in `solofold/ui` has one named export and a one-line TSDoc, and imports other components only through `solofold/ui/<Name>`.
- **DS-11 (M4)** A global `.css` file that sets `--primary` in `:root` with `light-dark()` changes `Button`'s primary background in both color schemes.
- **DS-12 (M4)** Every color token has distinct light and dark values, so emulating `prefers-color-scheme: dark` changes `--background` and `--foreground`.
- **DS-13 (M6)** `solofold add solofold/Dialog` copies `Dialog`'s files, and no other component's, into `src/`. Its CSS is then in the `components` layer, and `Dialog`'s imports of other components still point at `solofold/ui/<Name>`.

## Known limits

- All variants of a used component ship.
- Plain elements get only the reset. A bare `<button>` doesn't look like `Button`.
- System fonts only, and no icon set.
- An ejected component doesn't follow upgrades. `outdated` flags it stale.

## Decided in

- [Design system: tokens and base components](https://github.com/abduelhamit/solofold/issues/16), with its amendment from Toolchain versioning
- [UI SDK: integrate it, and where](https://github.com/abduelhamit/solofold/issues/23)
- [ADR 0007: The design system is imported; Libraries are copied in](../adr/0007-design-system-imported-not-copied.md)
