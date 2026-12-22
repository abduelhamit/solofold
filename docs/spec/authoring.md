# Authoring

## Purpose

How the Author writes a Page's source: VanJS 1.6 in strict TSX through Solofold's JSX adapter, the `page.tsx` contract, render modes, and the documented patterns for in-page routing and persistence.

## Interface

### `src/page.tsx` exports

| Export | Value | Default | Specified in |
|---|---|---|---|
| `default` | The Page's root component | Required | here |
| `render` | `"client" \| "static" \| "hydrate"` | `"client"` | here |
| `pack` | `boolean` | `true` | [build.md](build.md) |
| `fontRanges` | A string in `unicode-range` syntax | None | [assets.md](assets.md) |

These exports are part of the semver contract ([packaging.md](packaging.md)).

### Other source

- **Components:** one component per `.tsx` file under `src/`, as a named export, next to its `.module.css` ([styling.md](styling.md)).
- **`index.html`:** the Author-editable shell (`<html lang>`, title, meta, icon). [build.md](build.md) injects everything else.
- **Browser target:** the standard `browserslist` field in `package.json`, defaulting to `baseline widely available`. [build.md](build.md) resolves it.
- **Imports:**
  - `vanjs-core`: `van.state`, `van.derive` and the rest of VanJS 1.6. The Project doesn't list it: it is pinned inside `solofold` ([packaging.md](packaging.md)).
  - `solofold/jsx-runtime`: the JSX adapter. The Author never imports it, because the build compiles JSX with `importSource: "solofold"`.
  - Any npm package, and raw DOM and Web APIs.

## Behavior

### Runtime

- **VanJS 1.6.** The version is pinned inside `solofold`, so its runtime semantics are part of the semver contract ([packaging.md](packaging.md)).
- **No mandatory runtime.** VanJS is an ordinary tree-shaken import. A Page whose source uses neither JSX nor `vanjs-core` ships 0 bytes of it, so the toolchain's own mounting code doesn't depend on VanJS. Raw DOM and Web APIs work alongside components.
- **A component** is a plain VanJS function component: a function from props to a node. There is no custom-element or Web Component wrapper.
- **Strict TypeScript.** The build type-checks with the strict flags forced on and strips the types ([build.md](build.md)). Solofold's own VanJS typings replace `vanjs-core`'s ([diagnostics.md](diagnostics.md#vanjs-trap-detectors)).

### VanJS semantics the Author relies on

The Companion teaches these, and [diagnostics.md](diagnostics.md#vanjs-trap-detectors) turns each trap into a type error or a build warning:

- **Reads run once.** A component body and a plain `.val` read run once. To update the DOM, bind a `State` (`{count}`, `value={text}`) or wrap the read in a function (`{() => count.val * 2}`).
- **A function child returns one node** or a primitive. A fragment isn't one node, and the adapter throws on it.
- **State is replaced, never mutated:** `todos.val = [...todos.val, x]`.

### JSX adapter

Solofold owns and maintains the adapter and its element types, in the `solofold` package. The published `vanjs-jsx` isn't used.

- **Compilation:** each intrinsic element compiles to a `van.tags` call, so props, `State` bindings and function bindings keep VanJS semantics. A function component is called with its props.
- **React spellings** are mapped: `className` to `class`, `htmlFor` to `for`, `onDoubleClick` to `ondblclick`, and every other `on<Upper>…` handler (`onClick`) to its lowercase property (`onclick`). VanJS listens only in the bubble phase, so a capture-phase handler (`onClickCapture`) throws. The VanJS spellings work too.
- **Properties:** a prop that the DOM element has as a property is set as a property. So boolean props such as `checked={false}` and `disabled` work, and `value` sets the current value.
- **`<select value>`** selects the matching option. The adapter sets `value` as a property once the options exist, and again whenever they change, so the Author never meets VanJS's attribute trap.
- **`style`** takes a string, a `State` of a string, or a function returning one. It doesn't accept an object. Runtime values go in custom properties ([styling.md](styling.md#inline-styles)).
- **Types:**
  - Intrinsic elements are typed from the DOM's element types. Each prop takes the property's type, a `State` of it, or a function returning it.
  - `aria-*`, `data-*`, `role`, `class` and `for` take strings.
  - An event handler's `currentTarget` is the element.
  - Children are `Node | Primitive` ([diagnostics.md](diagnostics.md#vanjs-trap-detectors)).
- **Fragments** (`<>…</>`) flatten into their parent.

### Mounting

The toolchain owns mounting. [build.md](build.md) injects the mount point and the script into the shell, and the toolchain renders the default export into the mount point. The Author never mounts the root and never writes a `<script>` tag. That's why `static` and `hydrate` work without the Author changing the source.

### Render modes

The Author picks one per Page with `export const render`:

- **`client`** (default, recommended): the Page renders from JS at load.
- **`static`:** the Page is rendered once at build, and no component JS ships. Build-time data comes from imports such as `import items from "./items.json"`.
- **`hydrate`:** the Page is rendered at build, and at load VanJS replaces the prerendered tree. The UI ships twice. [Partial hydration](README.md#partial-hydration) is not in v0.

The same source builds in every mode. How the build prerenders, and which `static` Pages fail the build, is in [build.md](build.md). A `static` Page can't use behavior components from the design system.

### In-page routing pattern

A documented pattern in the Companion's `routing.md`, with no shipped API, no `solofold/route` helper and no trap line in the `AGENTS.md` block:

- **The route** is `van.state(location.hash.slice(1) || "/")`, updated on `hashchange`.
- **Navigation** uses `<a href="#/…">` or `location.hash = …`.
- **Route hashes start with `#/`,** so a plain `#id` stays an in-page anchor.
- **No `pushState`:** path routes throw `SecurityError` on `file://`.
- **`hydrate`:** the prerender loads the Page without a hash, so the markup shows the default view. A deep link shows that view until load, when VanJS replaces the tree.
- **`static`:** a `static` Page can't route. Registering a `hashchange` or `popstate` listener fails the build with `sf/static-routing` ([build.md](build.md)).

Check visits up to 5 routes per Page ([check.md](check.md)).

### Persistence pattern

A documented pattern in the Companion's `persistence.md`, with no shipped API:

- **Guarded access:** the whole storage access sits inside `try`/`catch`. This also covers the `SecurityError` that a sandboxed iframe throws on reading `window.localStorage`.
- **Validated shape:** the parsed value is validated, falling back to the initial value.
- **Saving** happens in a `van.derive`.
- **Key prefix:** every `localStorage` and `sessionStorage` key starts with the `name` field of `package.json` plus `:`, verbatim, for example `@team/invoice:todos`. Chromium and WebKit give all `file://` Pages one shared `localStorage`. Check warns `sf/storage-key` on unprefixed keys ([check.md](check.md)).
- **Storage unavailable:** the Page still works but doesn't persist.
- **`hydrate`:** the prerender runs with empty storage, so persisted values appear only after load. `persistence.md` says to use `client` when that flash matters.

## Diagnostics

This area emits no codes of its own:

- The VanJS typings and `van/static-read`: [diagnostics.md](diagnostics.md).
- `sf/static-routing` and `sf/static-behavior`: [build.md](build.md).
- `sf/storage-key`: [check.md](check.md).

## Acceptance criteria

- **AUTH-1 (M1)** The scaffolded `src/page.tsx` (`export default () => <main><h1>New Page</h1></main>`) builds into a Page that shows the heading at load. The Author's source contains no mount call and no `<script>` tag.
- **AUTH-2 (M1)** A `page.tsx` without `render` builds as `client`: the mount point in `dist/page.html` is empty and is filled at load.
- **AUTH-3 (M1)** `<p>{count}</p>` and `<p>{() => count.val * 2}</p>` update when `count.val` changes. `<input value={text}>` shows the new value when `text.val` changes.
- **AUTH-4 (M1)** `className`, `htmlFor` and `onClick` behave exactly like `class`, `for` and `onclick`.
- **AUTH-5 (M1)** `<input type="checkbox" checked={false}>` renders unchecked and `checked={true}` renders checked. `checked={done}` follows `done.val`.
- **AUTH-6 (M1)** `<select value="b">` with options `a`, `b` and `c` shows `b` selected at load. `value={choice}` follows `choice.val`.
- **AUTH-7 (M1)** `<input checked="yes">`, `<button onClick="go()">` and `style={{ color: "red" }}` each fail tsc at their file and line.
- **AUTH-8 (M1)** `` style={() => `--w: ${w.val}px`} `` updates the custom property when `w.val` changes.
- **AUTH-9 (M1)** A component that returns `<><li>a</li><li>b</li></>` puts both items directly into its parent, with no wrapper element.
- **AUTH-10 (M1)** A Page whose `page.tsx` builds its root with `document.createElement`, and imports neither JSX nor `vanjs-core`, contains no VanJS code.
- **AUTH-11 (M5)** With `render = "static"`, `dist/page.html` contains the rendered markup and no component JS.
- **AUTH-12 (M5)** With `render = "hydrate"`, the rendered markup is present before any script runs, and after load a bound counter button updates on click.
- **AUTH-13 (M5)** One `page.tsx` builds and passes check as `client`, `static` and `hydrate`, changing only the `render` export.
- **AUTH-14 (M3)** The `routing.md` example, built as a `client` Page and opened from `file://`, shows the `#/settings` view for a deep link, returns to the previous view on Back, and still scrolls to a plain `#id` anchor without changing the view.
- **AUTH-15 (M3)** The `persistence.md` example, opened from `file://`, restores its data after a reload under a key prefixed with the Project's `name`. When reading `localStorage` throws, or the stored value has the wrong shape, the Page renders with the initial value and stays usable.

## Known limits

- A `hydrate` Page with several views shows its default view until load, even for a deep link.
- A `hydrate` Page shows persisted values only after load.
- A `hydrate` Page ships its UI twice: as prerendered markup and as the code that replaces it.
- `style` takes only strings, so React-style style objects fail to type-check.

## Decided in

- [Rendering and reactivity model](https://github.com/abduelhamit/solofold/issues/10)
- [Authoring format](https://github.com/abduelhamit/solofold/issues/8), with its amendment from Diagnostic conventions
- [In-page routing and state persistence](https://github.com/abduelhamit/solofold/issues/20): the routing and persistence patterns
- [Styling approach](https://github.com/abduelhamit/solofold/issues/11): `style` for runtime values, respelled as a string while writing this file because the adapter's `style` takes no object
- [ADR 0002: VanJS as the runtime, written in TSX through a Solofold adapter](../adr/0002-vanjs-with-tsx.md)
