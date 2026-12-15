# Prerender in headless Chromium

For `static` and `hydrate` Pages, the build loads the built `client` Page in chrome-headless-shell and serializes the mount point. Check already uses this binary. The client code path runs unchanged at build, so Solofold maintains one JSX adapter rather than a server variant, and components that touch Web APIs or layout render correctly. When a render fails at build, the Author sees the same browser error it would see in Check.

To make builds deterministic, the browser context pins the time zone, the locale and the clock. The build takes the snapshot after `load`, once the DOM has gone 100 ms without changing, with a cap of 5 s. Network requests are not awaited. A `static` Page that still has requests or timers pending at the snapshot fails the build, because no JS ships to finish them. So does a `static` Page that registers a `hashchange` or `popstate` listener (through `addEventListener` or the `window.on…` property), because its in-page routes would be dead links. The build loads the Page without a hash, so a `hydrate` Page with several views prerenders its default view. Data a `static` Page needs at build time comes from imports such as `import items from './items.json'`.

## Considered Options

- **A Node DOM shim (linkedom, happy-dom, jsdom):** fast and needs no binary. But anything the shim lacks, such as `matchMedia`, `localStorage` or layout, breaks with errors that don't match the browser's. This is the fallback if build time or the binary becomes a problem.
- **mini-van `van-plate` string rendering:** needs a second adapter target, stubs out reactivity, and breaks on any Web API.
- **Waiting for network idle:** would bake whatever the API returned at build time into the Page, and make builds depend on the network.
