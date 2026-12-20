# Plain CSS with CSS Modules, no utility-class framework

The Author styles a Page with standard CSS, scoped through CSS Modules (`*.module.css`) and compiled by Lightning CSS. Global `.css` files are allowed for resets and tokens. We chose this over Tailwind, the framework LLMs are often assumed to prefer, for three reasons:

- **Size.** For one UI, Tailwind v4 measured about 5x the raw bytes of plain CSS with tokens (8.7 KB against 1.6 KB for CSS plus markup), and its empty-Page cost alone is 4.2 KB. Raw bytes are a Page goal.
- **Silent failures.** A wrong or v3-era Tailwind class emits nothing and exits 0. A CSS Module gets a generated `.d.ts`, so a misspelled class is a type error.
- **Collisions.** Scoping keeps components copied in from the Library from colliding with each other.

Unused styles cost 0 bytes at three levels:

- A CSS file ships only if the tree-shaken JS imports it.
- Module classes that nothing references are dropped. Any dynamic access to a module keeps all of its classes.
- Custom properties whose name appears neither in a `var()` nor anywhere in the output JS are dropped. Counting any mention in JS keeps tokens read through `getPropertyValue` or set in inline styles.

Global CSS is never purged, because guessing which classes are used is unsafe.

## Considered Options

- **Tailwind or another utility framework as the default:** rejected for the size and silent-failure reasons above. npm is open, so it can still be imported, but the Companion does not teach it and the build gives it no support.
- **Native `@scope`:** not Baseline widely available (Safari 26.4), so it breaks the default target.
- **Global CSS with naming conventions:** gives no typo detection and no class minification.
- **CSS-in-JS:** adds runtime bytes for no gain.
