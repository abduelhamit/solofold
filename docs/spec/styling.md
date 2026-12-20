# Styling

## Purpose

How a Page is styled: plain CSS, scoped through typed CSS Modules and compiled by Lightning CSS. Unused styles cost 0 bytes, and a fixed cascade layer order means the Author's styles always beat the design system's.

## Interface

- **`*.module.css`:** a component's styles, imported as `import s from "./Card.module.css"` and used as `class={s.title}`.
- **Other `.css` files:** global styles such as Page-wide rules and token overrides, imported for their side effects (`import "./theme.css"`).
- **`.solofold/types/`:** a generated `.d.ts` per CSS Module, with one export per class. It's gitignored, and Solofold's base tsconfig puts it on `rootDirs` ([build.md](build.md)).
- **Layer order:** fixed by the build, which also assigns each CSS file its layer ([build.md](build.md#css)).

## Behavior

### Format

- The Author writes standard CSS, including nesting, custom properties and `light-dark()`. Lightning CSS lowers it for the Page's target ([build.md](build.md)).
- There is no Sass or Less, no built-in utility-class framework and no CSS-in-JS runtime.
- npm stays open, so Tailwind or a CSS-in-JS library can be imported. The Companion doesn't teach them, and the build gives them no support.

### CSS Modules

- **Scoping:** class names are minified to short hashes, so classes in different modules never collide. This includes Library components copied into `src/`.
- **Types:** before tsc runs, the build generates a `.d.ts` per `*.module.css` into `.solofold/types/`, with one export per class. A misspelled class is a type error.
- **Compilation** and tree-shaking per class are specified in [build.md](build.md#css).

### Unused styles cost 0 bytes

Unused CSS files, module classes and custom properties don't ship ([build.md](build.md#css)). What that means for the Author:

- Read module classes statically (`s.title`). Any non-static access, such as `s[variant]`, keeps every class of that module.
- Global CSS rules are never purged, so they cost bytes whether or not they match.
- A custom property ships only if some `var()` or the output JS mentions it.

### Tokens and color schemes

- **Tokens** are CSS custom properties on `:root`. There is no JS token layer. Which tokens exist is in [design-system.md](design-system.md#tokens).
- **Light and dark:** `color-scheme: light dark` plus `light-dark()` in token values. A Page follows `prefers-color-scheme` by default, and forces a scheme by setting `color-scheme` on the root element.
- **Themes** override the custom properties ([design-system.md](design-system.md#theming)).

### Cascade layers

The build declares a fixed layer order and assigns each CSS file to a layer by where it comes from ([build.md](build.md#css)). Later layers win, whatever the selector specificity, so the Author's styles always beat npm CSS and the design system's. The Author doesn't write `@layer` to get there.

### Inline styles

`style` is for values computed at runtime. The recommended pattern sets a custom property and reads it from module CSS:

```tsx
<div class={s.bar} style={() => `--w: ${w.val}%`} />
```

```css
.bar { inline-size: var(--w); }
```

Static styling belongs in CSS files. `style` takes only a string, a `State` of one or a function returning one ([authoring.md](authoring.md#jsx-adapter)).

## Diagnostics

None of its own. A misspelled module class is a tsc error.

## Acceptance criteria

- **STYLE-1 (M1)** `import s from "./Card.module.css"` with `class={s.title}` renders the element with a hashed class that the module's `.title` rule styles.
- **STYLE-2 (M1)** Two modules that both define `.title` style their own elements only.
- **STYLE-3 (M1)** `class={s.titel}`, where the module defines only `.title`, fails tsc at its file and line. No generated `.d.ts` is written inside `src/`.
- **STYLE-4 (M1)** `` style={() => `--w: ${w.val}%`} `` and a module rule `inline-size: var(--w)` resize the element when `w.val` changes.
- **STYLE-5 (M1)** With `prefers-color-scheme: dark` emulated, a token defined with `light-dark()` resolves to its dark value. `color-scheme: light` on the root element forces the light value.

## Known limits

- Module classes read non-statically all ship.
- Global CSS rules always ship.

The build's CSS limits, including runtime-injected layers, are in [build.md](build.md#known-limits).

## Decided in

- [Styling approach](https://github.com/abduelhamit/solofold/issues/11)
- [ADR 0001: Plain CSS with CSS Modules, no utility-class framework](../adr/0001-plain-css-with-css-modules.md)
