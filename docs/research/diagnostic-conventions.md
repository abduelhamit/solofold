# Fact-check: diagnostic conventions for build and check output

Research for [#18](https://github.com/abduelhamit/solofold/issues/18). It measures what the tools in Solofold's build and check already emit, and which VanJS traps each layer (runtime debug build, types, lint) can catch. It does not decide anything.

Checked 2026-12-14 on an Apple M2 Pro, Node 24.22.2, pnpm 12.29.0. Each claim is tagged **[measured]** (run here, output kept in [`diagnostic-conventions/`](diagnostic-conventions/)), **[doc]** (from a primary source or the package's own files) or **[unverified]**.

| Package | Version |
|---|---|
| vanjs-core | 1.6.2 |
| typescript (TS 7, Go-native) | 7.0.2 |
| typescript (for comparison) | 5.9.3, 6.0.3 |
| @typescript/typescript6 (compat alias used by typescript-eslint) | 6.0.2 |
| vite / rolldown (bundled) | 8.4.2 / 1.4.0 |
| lightningcss | 1.33.0 |
| vite-plugin-singlefile | 2.3.4 |
| oxlint | 1.97.0 |
| eslint / @typescript-eslint/parser | 10.17.0 / 8.75.0 |
| happy-dom (DOM for runtime checks) | 21.0.4 |

The scratch project is the `van-jsx` arm of `origin/prototype/authoring-format`. It uses the same `jsx/jsx-runtime.ts` adapter, `tsconfig.json` and Vite config, plus the experiment folders listed in [Scripts](#scripts).

## Summary

- **The VanJS debug build catches none of the four named traps except arrays from a binding function and State misuse.** It misses `null` from a binding function (which VanJS explicitly allows), in-place mutation and static `.val` reads. Errors raised inside a binding function go to `console.error`; they do not throw. It costs +2,443 B raw / +941 B gzip on the prototype Page.
- **Types can catch three traps cheaply.** A stricter `children` type in the adapter rejects `{() => cond ? <p/> : null}` and `{() => items.map(...)}`. A Solofold re-typing of `vanjs-core`, swapped in with tsconfig `paths`, makes `todos.val.push(x)` and `todos.val[0].done = true` type errors. The getter/setter split breaks a common spread-copy pattern, but a same-typed `val: DeepReadonly<T>` does not.
- **A static `{count.val}` is not reliably catchable by types.** A branded-getter experiment catches the bare case. It misses `{count.val + 1}` and `{items.val.length}`, and it gives a false positive on the idiomatic `{() => <p>{count.val}</p>}`.
- **A syntactic lint rule catches both mutation and static reads**, with 50/50 hits and 0 false positives on 10 fixture files. oxlint with a JS plugin ran in 100 ms; ESLint with `@typescript-eslint/parser` ran in 258 ms. typescript-eslint 8.75 **refuses to load next to TS 7**, so it needs the `@typescript/typescript6` alias.
- **tsc's plain format is one header line per error plus indented elaboration lines**, with no related info and no summary. `--pretty` adds a code frame, related info and a per-file summary. TS 7.0.2 ships an `unstable/sync` API that returns structured diagnostics (code, UTF-16 offsets, `messageChain`, `relatedInformation`).
- **Vite/Rolldown build errors are inconsistent in shape.** The unresolved relative import carries `code`, `id`, `loc`, `frame` and a rich message. The CSS Module syntax error carries `plugin`, `id` and `loc` but no frame. The unresolved bare import is a bare `Error` with only a message. Only the first error is reported.

## 1. VanJS 1.6 debug build

**Exists and is importable as `vanjs-core/debug`** [doc: `vanjs-core@1.6.2/package.json`]. Its `exports` map contains `"./debug": "./src/van.debug.js"`. `van.debug.js` imports `./van.js` and wraps it, so an exact-match alias swaps it in without touching its own import [measured: [`vite.config.ts`](diagnostic-conventions/vite.config.ts)]:

```ts
{ find: /^vanjs-core$/, replacement: "vanjs-core/debug" }
```

- **The debug typings are byte-identical to the normal ones** (`van.debug.d.ts` = `van.d.ts`) [measured: `diff`]. So the debug-only exports `startCapturingErrors`, `stopCapturingErrors` and `capturedErrors` are untyped.
- **Size** [measured, the prototype Page built with `vite-plugin-singlefile`]:

  | Build | raw | gzip -9 | brotli -q 11 |
  |---|---|---|---|
  | normal | 3,777 B | 1,873 B | 1,602 B |
  | debug | 6,220 B | 2,814 B | 2,438 B |
  | delta | +2,443 | +941 | +836 |

**What it checks** [doc: `src/van.debug.js`]. All messages, verbatim:

| Check | Message |
|---|---|
| state value is a State | `State couldn't have value to other state` |
| state value is a DOM Node | `DOM Node is not valid value for state` |
| `van.derive` argument | ``Must pass-in a function to `van.derive` `` |
| child type (also a binding's result, or a State's `val` used as a child) | `Only DOM Node, string, number, boolean, bigint, null, undefined are valid child of a DOM Element` |
| binding returns a different node that is already connected | `If the result of complex binding function is not the same as previous one, it shouldn't be already connected to document` |
| static child node already connected | `You can't add a DOM Node that is already connected to document` |
| `van.add` first argument | ``1st argument of `van.add` function must be a DOM Element object`` |
| lowercase `on…` prop | `Invalid property value for ${k}: Only functions and null are allowed for ${k} property` |
| camelCase `on…` attribute | `Invalid property value for ${k}: Only strings are allowed for ${k} attribute` |
| other prop values | `Invalid property value for ${k}: Only string, number, boolean, bigint and null are valid prop value types` |
| `van.tags(ns)` | ``Must provide a string for parameter `ns` in `van.tags` `` |
| `van.hydrate` arguments | ``1st argument of `van.hydrate` function must be a DOM Node object``, ``2nd argument of `van.hydrate` function must be a function`` |

**Throw versus log** [measured: [`runtime/traps.mjs`](diagnostic-conventions/runtime/traps.mjs)]. Checks on static arguments throw synchronously. Checks inside a binding function (its result) are caught by VanJS's `runAndCaptureDeps`, which calls `console.error(e)` and continues. They never reach the caller. With `startCapturingErrors()` the messages go to an array instead [doc].

**The named traps**, run against both builds under happy-dom [measured: [`runtime/out-normal.txt`](diagnostic-conventions/runtime/out-normal.txt), [`runtime/out-debug.txt`](diagnostic-conventions/runtime/out-debug.txt)]:

| Trap | Normal build | Debug build |
|---|---|---|
| (a) Binding returns `null` first, then a node | stays empty forever, silent | same, silent (`null` is an allowed child) |
| (a) Binding returns a node, then `null`, then a node | node removed for good, silent | same, silent |
| (a) Binding returns an array | renders the array stringified as one Text node | `console.error`: `Only DOM Node, string, … valid child of a DOM Element`; renders nothing |
| (b) `items.val.push(x)` | no update, silent | same, silent |
| (c) `p(count.val)` static read | renders once, never updates, silent | same, silent |
| (d) `van.state(van.state(1))` | silent | throws `State couldn't have value to other state` |
| (d) `State<{a:1}>` passed as a child | renders `[object Object]` | `console.error`: `Only DOM Node, …` |
| (d) a State passed as a prop | allowed by design (it binds) | allowed; its value is validated as a prop value |

VanJS documents the `null` behavior: "Removed DOM node will never be brought back … If you want to hide a child temporarily and potentially bring it back later, return `""`" [doc: [tutorial#removing-a-dom-node](https://vanjs.org/tutorial#removing-a-dom-node)]. On mutation: "you should never mutate the underlying object of `val` itself … Doing so will not trigger the DOM tree update as you would expect" [doc: [tutorial#state-val-is-immutable](https://vanjs.org/tutorial#state-val-is-immutable)]. Mechanism [doc: `van.js`]: the `val` setter does `if (v !== this.rawVal)`, and a binding whose `_dom` is `null` is filtered out by `keepConnected`.

## 2. Type-level detection (TS 7.0.2; cross-checked on 5.9.3)

Cases are in [`types/cases/`](diagnostic-conventions/types/cases/), one tsconfig per typing variant, and outputs are in [`types/out/`](diagnostic-conventions/types/out/). The TS 5.9.3 output for the strict variant matched TS 7 line for line [measured].

### (a) Function child returning an array or `null`

- **With the prototype adapter as is (`children?: ChildDom`, VanJS's type)** [measured]:
  - Arrays are already rejected, because VanJS's `BindingFunc` returns `ValidChildDomValue` with no arrays.
  - `null` is accepted, because `ValidChildDomValue` includes `null | undefined`.

  The array error:

  ```
  cases/a-array.tsx(3,29): error TS2322: Type '() => Element[]' is not assignable to type 'ChildDom'.
    Type '() => Element[]' is not assignable to type '(dom?: Node | undefined) => ValidChildDomValue'.
      Type 'Element[]' is not assignable to type 'ValidChildDomValue'.
  ```

- **With a three-line change to the adapter** [measured: [`types/strict/jsx-runtime.ts`](diagnostic-conventions/types/strict/jsx-runtime.ts)]:

  ```ts
  type Primitive = string | number | boolean | bigint;
  type Child = Primitive | Node | null | undefined | StateView<Primitive> | (() => Primitive | Node) | readonly Child[];
  // Attrs: children?: Child;
  ```

  Both cases are rejected, verbatim:

  ```
  cases/a-array.tsx(3,29): error TS2322: Type '() => Element[]' is not assignable to type 'Child'.
    Type '() => Element[]' is not assignable to type '() => Node | Primitive'.
      Type 'Element[]' is not assignable to type 'Node | Primitive'.
  cases/a-null.tsx(3,30): error TS2322: Type '() => Element | null' is not assignable to type 'Child'.
    Type '() => Element | null' is not assignable to type '() => Node | Primitive'.
      Type 'Element | null' is not assignable to type 'Node | Primitive'.
        Type 'null' is not assignable to type 'Node | Primitive'.
  ```

  These are 241 and 319 characters. [`cases/a-ok.tsx`](diagnostic-conventions/types/cases/a-ok.tsx) still compiles with no error. It covers a binding returning `""`, a binding returning a `<ul>` with mapped children, a State child, a template-string binding, static `null`, and a fragment with an array.
- The error names the type (`Child`), not the cause. It does not say "return `""` instead of `null`". A type cannot carry that hint, except through a well-named type alias.

### (b) Deep-readonly `State<T>.val`

**V1, getter `DeepReadonly<T>` and setter `T`** (TS ≥ 5.1 allows unrelated get/set types) [measured: [`types/strict/van.d.ts`](diagnostic-conventions/types/strict/van.d.ts), output [`tsc7-strict-all.txt`](diagnostic-conventions/types/out/tsc7-strict-all.txt)]:

- It catches the mutations.
- It also breaks the idiomatic copy `todos.val = todos.val.map(x => x.id === id ? { ...x, done: !x.done } : x)` whenever `T` has a nested array. The spread copy keeps `readonly string[]`, which is not assignable to the setter's mutable `string[]`:

  ```
  cases/b-ok.tsx(9,3): error TS2322: Type '{ readonly id: number; readonly text: string; readonly done: boolean; readonly tags: readonly string[]; }[]' is not assignable to type 'Todo[]'.
    Type '{ readonly id: number; readonly text: string; readonly done: boolean; readonly tags: readonly string[]; }' is not assignable to type 'Todo'.
      Types of property 'tags' are incompatible.
        The type 'readonly string[]' is 'readonly' and cannot be assigned to the mutable type 'string[]'.
  ```

**V2, getter and setter both `DeepReadonly<T>`** [measured: [`types/strict/van-v2.d.ts`](diagnostic-conventions/types/strict/van-v2.d.ts), output [`tsc7-strict-all-v2.txt`](diagnostic-conventions/types/out/tsc7-strict-all-v2.txt)]. This needs no get/set split. `b-ok.tsx` and `b-nested.tsx` compile clean; they cover spread-append, `filter`, `map` with spread, `count.val++`, `+=`, `van.derive`, a State as the `value` prop, and a nested-array copy. Verbatim on [`b-mutate.tsx`](diagnostic-conventions/types/cases/b-mutate.tsx):

```
cases/b-mutate.tsx(5,13): error TS2339: Property 'push' does not exist on type 'readonly { readonly id: number; readonly text: string; readonly done: boolean; readonly tags: readonly string[]; }[]'.
cases/b-mutate.tsx(8,17): error TS2540: Cannot assign to 'done' because it is a read-only property.
cases/b-mutate.tsx(9,22): error TS2339: Property 'push' does not exist on type 'readonly string[]'.
cases/b-mutate.tsx(10,13): error TS2339: Property 'sort' does not exist on type 'readonly { readonly id: number; readonly text: string; readonly done: boolean; readonly tags: readonly string[]; }[]'.
cases/b-mutate.tsx(10,19): error TS7006: Parameter 'a' implicitly has an 'any' type.
cases/b-mutate.tsx(10,22): error TS7006: Parameter 'b' implicitly has an 'any' type.
```

Notes:

- The `DeepReadonly` type is printed expanded, so message length grows with the shape of `T`: 199 characters here.
- One root cause (`sort` on a readonly array) produced three errors. Two of them are cascading TS7006s on the callback parameters [measured].
- None of the messages says "VanJS compares by identity; assign a new value".

**How to swap the typings:**

| Mechanism | Result |
|---|---|
| tsconfig `paths: { "vanjs-core": ["<solofold>/van.d.ts"] }` | **Works** [measured]. tsc uses the replacement, and Vite still resolves the real package: the build output was byte-identical with and without the mapping. Vite reads tsconfig `paths` only with `resolve.tsconfigPaths: true`, whose default is `false` [doc: `vite/dist/node/index.d.ts`]. This is the same mechanism the prototype already uses for `solofold/jsx-runtime`. |
| `declare module "vanjs-core" { interface State<T> { get val(): …; set val(v: T) } }` | **Not usable.** TS 5.9.3 and 6.0.3 report `error TS2300: Duplicate identifier 'val'.` (three times), and with `skipLibCheck: true` the override silently does nothing. TS 7.0.2 reports no error, even with `skipLibCheck: false`, and the override takes effect [measured: [`tsc5-augment-nolibskip.txt`](diagnostic-conventions/types/out/tsc5-augment-nolibskip.txt), [`tsc7-augment.txt`](diagnostic-conventions/types/out/tsc7-augment.txt)]. That is a divergence from 5.x/6.x, not a documented feature [unverified whether intended]. |
| A `solofold/van` module (Vite alias plus tsconfig `paths`) that re-exports the default `vanjs-core` export cast to Solofold's `Van` type | Same mechanism as the first row, but Authors import `solofold/van` instead of `vanjs-core` [not measured]. |

### (c) Static `{count.val}` as a JSX child

With the plain, child-strict and V2 typings, `{count.val}` is a `number` and compiles [measured: `c-static.tsx`, no error in any of those configs].

A branded-getter experiment [measured: [`types/brand/`](diagnostic-conventions/types/brand/), [`types/cases/c-brand.tsx`](diagnostic-conventions/types/cases/c-brand.tsx)] makes `get val()` return `T & { readonly [read]?: true }` for primitives, and the child type accept only `T & { readonly [read]?: undefined }`. Results:

| Case | Wanted | Result |
|---|---|---|
| `<p>{count.val}</p>` | error | error (6-line chain about `[read]`) |
| `<p>{items.val.length}</p>` | error | **missed** (`length` is unbranded) |
| `<p>{count.val + 1}</p>` | error | **missed** (arithmetic drops the brand) |
| `<p>{() => count.val}</p>` | pass | pass |
| `<div>{() => <p>Count: {count.val}</p>}</div>` | pass | **false positive** |

A type cannot see whether a JSX child sits inside a binding function, so the idiomatic form is flagged. The error text is also opaque (`Type 'number & { readonly [read]?: true | undefined; }' is not assignable to type 'Child'. …`). The conclusion of 2(c): not reliably catchable at the type level.

## 3. tsc diagnostic output

**Plain format** (`--pretty false`, which is also the default when stdout is not a TTY) [measured: [`tsc-pretty-false.txt`](diagnostic-conventions/types/out/tsc-pretty-false.txt)]. TS 5.9.3 output is byte-identical:

- one header line `file(line,col): error TSxxxx: message`, with 1-based line and column and the path relative to the cwd
- then elaboration lines, indented two spaces per level
- no related information, code frame or summary line
- exit code 1 on errors

```
cases/p-more.tsx(3,32): error TS2322: Type '(e: KeyboardEvent) => void' is not assignable to type 'Handler<HTMLButtonElement, MouseEvent>'.
  Types of parameters 'e' and 'e' are incompatible.
    Type 'MouseEvent & { currentTarget: HTMLButtonElement; }' is missing the following properties from type 'KeyboardEvent': charCode, code, isComposing, key, and 8 more.
cases/p-more.tsx(4,31): error TS2322: Type '{ valeu: State<string>; }' is not assignable to type 'Props<HTMLInputElement>'.
  Property 'valeu' does not exist on type 'Props<HTMLInputElement>'. Did you mean 'value'?
cases/p-prop.tsx(3,31): error TS2322: Type 'State<number>' is not assignable to type 'Bindable<string> | undefined'.
  Type 'State<number>' is not assignable to type 'State<string>'.
    Type 'number' is not assignable to type 'string'.
cases/p-prop.tsx(3,41): error TS2322: Type 'string' is not assignable to type 'Bindable<boolean> | undefined'.
```

**Pretty format** (`--pretty true`, ANSI colors) [measured: [`tsc-pretty-true.txt`](diagnostic-conventions/types/out/tsc-pretty-true.txt), escapes stripped]. Compared with the plain format, it:

- uses `file:line:col - error TSxxxx:`
- adds a code frame with `~` underline
- adds **related information** ("The expected type comes from …"), which the plain format drops
- ends with `Found N errors in M files.` and a per-file table

```
cases/p-more.tsx:3:32 - error TS2322: Type '(e: KeyboardEvent) => void' is not assignable to type 'Handler<HTMLButtonElement, MouseEvent>'.
  Types of parameters 'e' and 'e' are incompatible.
    Type 'MouseEvent & { currentTarget: HTMLButtonElement; }' is missing the following properties from type 'KeyboardEvent': charCode, code, isComposing, key, and 8 more.

3 export const H = () => <button onClick={(e: KeyboardEvent) => console.log(e.key)}>Go</button>;
                                 ~~~~~~~

  ../jsx/jsx-runtime.ts:9:3 - The expected type comes from property 'onClick' which is declared here on type 'Props<HTMLButtonElement>'
    9   onClick?: Handler<E, MouseEvent>;
        ~~~~~~~

…

Found 5 errors in 2 files.

Errors  Files
     3  cases/p-more.tsx:3
     2  cases/p-prop.tsx:3
```

TS 5.9.3's pretty output differs only in the related-info layout: the message sits on the same line as the location [measured].

**Lengths** [measured, plain format]:

| Error | Characters | Lines |
|---|---|---|
| JSX intrinsic prop mismatches with the adapter's types | 111–363 | 1–3 |
| Event-handler mismatch (longest) | 363 | 3 |
| Mistyped prop with did-you-mean | 215 | 2 |
| `State<number>` passed to `value` | 237 | 3 |
| Pretty output for the same 5 errors | 1,979 total (plain: 1,160) | |

**The CSS Module typo** prints the whole module type. TS truncates it at about 350 characters with `... 32 more ...` for 40 classes [measured: [`tsc-cssmod40.txt`](diagnostic-conventions/types/out/tsc-cssmod40.txt)]:

```
cssmod/A.tsx(2,42): error TS2551: Property 'titel' does not exist on type '{ readonly title: string; readonly class0Name: string; … ... 32 more ...; readonly class38Name: string; }'. Did you mean 'title'?
```

Side finding: Lightning CSS omits a class from `exports` when its only rule is empty (`.title{}`). The generated `.d.css.ts` then lacks it [measured].

**Machine-readable output:**

- **The CLI has no JSON output.** `tsc --help --all` lists `--pretty`, `--quiet`, `--noErrorTruncation`, `--diagnostics` and `--extendedDiagnostics`, and nothing for JSON [measured].
- **TS 7.0.2 ships an API at `typescript/unstable/sync` and `typescript/unstable/async`** [doc: `typescript@7.0.2/package.json` `exports`]. It spawns the native binary and talks to it over a pipe.
  - `new API({ cwd })`, then `.updateSnapshot({ openProjects: [tsconfig] })`, then `.getProject(tsconfig).program.getSemanticDiagnostics()` returns `{ fileName, pos, end, code, category, text, messageChain?, relatedInformation? }` [measured: [`types/tsc-api.mjs`](diagnostic-conventions/types/tsc-api.mjs), output [`tsc-api.json`](diagnostic-conventions/types/out/tsc-api.json)].
  - `pos` and `end` are **UTF-16 offsets**, not line and column. Line and column must be computed [measured with non-ASCII text before the error].
  - Wall time on the 2-file case: about 100 ms, against about 80 ms for the CLI [measured].
  - The TS 7.0 announcement says "TypeScript 7.0 … does not ship with an API" and "We expect TypeScript 7.1 to ship with a new (and different) API" [doc: [announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)]. So the `unstable/*` surface is explicitly not stable.
- **The 5.x/6.x JS API** (`ts.createProgram`, `getPreEmitDiagnostics`) is not in the `typescript@7` package. It would need `@typescript/typescript6` alongside [doc: announcement].

## 4. Lint on Author source

**Rules** [measured: [`lint/van-plugin.mjs`](diagnostic-conventions/lint/van-plugin.mjs), about 60 lines]. One ESLint-format plugin runs unchanged in ESLint and as an oxlint JS plugin:

- `van/no-static-val`: a `.val` member read inside a `JSXExpressionContainer` (child or attribute), unless some enclosing function sits directly in a JSX container or is passed to `*.derive`. This catches `{x.val}`, `{x.val + 1}` and `value={x.val}`. It passes `{() => x.val}`, `{() => <p>{x.val}</p>}`, `onClick={() => x.val++}` and `.map` callbacks inside a binding.
- `van/no-val-mutation`: any of these whose member chain passes through `.val` below its top:
  - a call to `push`/`pop`/`shift`/`unshift`/`splice`/`sort`/`reverse`/`fill`/`copyWithin`/`set`/`add`/`delete`/`clear`
  - an assignment or update
  - a `delete`

  This catches `x.val.push(…)`, `x.val[i]!.prop = …` and `x.val.count++`. It passes `x.val = …` and `x.val++`.
- **Limit**: no type information, so any object with a `.val` property matches. A `.val` read stored in a component-body variable (`const v = x.val; … {v}`) is not caught [by construction].

**Fixtures**: 10 generated TSX files, 33 lines each, each with 5 traps and 9 correct reactive uses [measured: [`lint/gen-fixtures.mjs`](diagnostic-conventions/lint/gen-fixtures.mjs)]. Both linters reported exactly 50 errors, all on TRAP lines, with 0 false positives.

**Wall time**, median of 10 cold CLI runs [measured: [`lint/bench.mjs`](diagnostic-conventions/lint/bench.mjs)]:

| Command | Median | Min | Max |
|---|---|---|---|
| `eslint src` (flat config, `@typescript-eslint/parser`, no type info, the 2 rules) | 258 ms | 251 | 408 |
| `oxlint src` with the rules as a JS plugin (`jsPlugins`) | 100 ms | 99 | 178 |
| `oxlint src`, built-in defaults, no JS plugin (reference) | 45 ms | 42 | 49 |

**Compatibility:**

- **typescript-eslint 8.75.0 refuses to load when `typescript` resolves to 7.0.2** [measured]. Verbatim:

  ```
  typescript-eslint does not support TS 7.0.
  Please see https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0 to run typescript-eslint using the TS 6 API.
  ```

  The measured run used `"typescript": "npm:@typescript/typescript6@^6.0.2"` in a separate package [`lint/package.json`](diagnostic-conventions/lint/package.json). That is a second TypeScript in the toolchain.
- **oxlint parses TS/TSX natively** and needs no TypeScript package [measured].
- **oxlint JS plugins are alpha** [doc]. The config schema says "JS plugins are in alpha and not subject to semver". The docs say: "JS plugins are currently in alpha, and remain under active development". The docs list as supported: AST traversal, `node.parent` and `context.sourceCode.getAncestors`, fixes, selectors, and `SourceCode` APIs. They list as unsupported: custom parsers, and "Lint rules that rely on TypeScript type-awareness" [doc: [oxc.rs js-plugins](https://oxc.rs/docs/guide/usage/linter/js-plugins.html)].

**Output formats** [measured]:

- **oxlint auto-switches to its `agent` format** when `AI_AGENT` or `CLAUDECODE` is set in the environment. Without them it prints a graphical code frame. It also offers `--format json|unix|github|sarif|…` and has a `--type-check` flag (TS diagnostics via tsgolint; not measured). The agent format is one line per finding, `file:line:col: severity plugin(rule): message`, 1,142 characters for C0's 5 findings ([`lint/oxlint-agent-C0.txt`](diagnostic-conventions/lint/oxlint-agent-C0.txt)):

  ```
  src/C0.tsx:9:3: error van(no-val-mutation): `todos0.val.push(t)` changes the value in place; VanJS compares by identity, so nothing re-renders. Assign a new value: `x.val = [...x.val, item]` or `{ ...x.val, key }`. see: node_modules/solofold/docs/reactivity.md#replace-dont-mutate
  ```

  The `see:` targets in these rule messages are placeholders, not existing docs.
- **oxlint JSON** gives `{message, code, severity, filename, labels: [{span: {offset, length, line, column}}]}`.
- **ESLint's default `stylish` format** groups findings under the absolute file path, with padded columns ([`lint/eslint-stylish-C0.txt`](diagnostic-conventions/lint/eslint-stylish-C0.txt)).

## 5. Vite 8 / Rolldown / Lightning CSS error shapes

Captured with `vite.build()` in a try/catch [measured: [`errors/capture.mjs`](diagnostic-conventions/errors/capture.mjs), output [`errors/capture-out.txt`](diagnostic-conventions/errors/capture-out.txt); CLI output in `errors/*/cli.clean.txt`].

- **The thrown object has one own key, `errors`** (an array). The CLI prints `Build failed with N error(s):` followed by a 7-line Node stack trace through rolldown and vite internals.
- **Only the first error is reported** [measured]. In both orders tried (relative import first, bare import first), a file with one unresolved relative and one unresolved bare import reported only the relative one.

**The three shapes:**

| Case | `name` | `code` | `plugin` / `hook` | `id` | `loc` | `frame` | Other |
|---|---|---|---|---|---|---|---|
| CSS Module syntax error | `SyntaxError` | `PLUGIN_ERROR` | `vite:css` / `transform` | absolute path | `{file, line: 4, column: 14}` | **none** | `fileName`, `data: {ParserError: {type: "SelectorError", value: {type: "PseudoElementExpectedIdent"}}}` |
| Unresolved relative import | `Error` | `UNRESOLVED_IMPORT` (also `kind`) | – | absolute importer path | `{line: 2, column: 23, file}` | yes | `exporter: "./helpers"`, `pos: 53` |
| Unresolved bare import | `Error` | – | – | – | – | – | message only; Vite's own check, raised after chunks were rendered and written |

**Column conventions differ** [measured]:

- Rolldown's `loc.column` is 0-based (23), while its message prints `2:24`.
- For the CSS error, Lightning CSS's own `loc.column` is 15 (1-based, at the `{` after the offending space). Vite's `loc.column` is 14, and Vite's CLI header prints `:4:14`.
- tsc, ESLint and oxlint print 1-based columns.

**Verbatim CLI text, Lightning CSS syntax error in a CSS Module** (`.card:hover:: {` on line 4):

```
error during build:
  Build failed with 1 error:
  
  [plugin vite:css] <diag>/errors/css/App.module.css:4:14
  SyntaxError: [lightningcss] Invalid token in pseudo element: WhiteSpace(" ")
  
      at aggregateBindingErrorsIntoJsError (file:///…/rolldown/dist/shared/error-DOmpHbYe.mjs:110:18)
      … 6 more stack lines …
```

**Lightning CSS called directly** (`transform`) throws `SyntaxError` with these keys:

- `fileName`
- `source`: the whole input
- `loc: {line: 4, column: 15}`
- `data: {type: "SelectorError", value: {type: "PseudoElementExpectedIdent"}}`
- message `Invalid token in pseudo element: WhiteSpace(" ")`

**Verbatim CLI text, Rolldown unresolved import:**

```
error during build:
  Build failed with 1 error:
  
  [UNRESOLVED_IMPORT] Could not resolve './helpers' in errors/import/main.tsx
     ╭─[ errors/import/main.tsx:2:24 ]
     │
   2 │ import { helper } from "./helpers";
     │                        ─────┬─────  
     │                             ╰─────── Module not found.
     │ 
     │ Help: 'errors/import/main.tsx' is imported by the following path:
     │         - errors/import/main.tsx
     │         - errors/import/index.html
  ───╯
```

Its `frame` field is a separate, Rollup-style frame: `2: import { helper } from "./helpers";` with a `^` on the next line.

**Verbatim CLI text, unresolved bare import:**

```
  Error: [vite]: Rolldown failed to resolve import "canvas-confetti" from "<diag>/errors/bare/main.tsx".
  This is most likely unintended because it can break your application at runtime.
  If you do want to externalize this module explicitly add it to
  `build.rolldownOptions.external`
```

## Scripts

All under [`docs/research/diagnostic-conventions/`](diagnostic-conventions/). Run `pnpm install` there and in `lint/`. `node_modules` and the generated outputs are git-ignored.

| File | Measures |
|---|---|
| `package.json`, `tsconfig.json`, `vite.config.ts`, `jsx/`, `src/`, `gen-css-types.mjs` | The prototype `van-jsx` arm; `VAN_DEBUG=1 OUT=dist-debug npx vite build` builds the debug variant (§1) |
| `runtime/traps.mjs normal\|debug` | VanJS traps under happy-dom (§1) |
| `types/tsconfig.<variant>.json` + `types/cases/` | Typing variants: `current`, `strict-child`, `strict-all` (V1), `strict-all-v2`, `augment`, `brand`, `p`, `cssmod` (§2, §3); run `npx tsc -p types/tsconfig.<variant>.json --pretty false` |
| `types/tsc-api.mjs <tsconfig>` | TS 7 `unstable/sync` diagnostics as JSON (§3) |
| `lint/van-plugin.mjs`, `lint/eslint.config.mjs`, `lint/.oxlintrc.json`, `lint/gen-fixtures.mjs`, `lint/bench.mjs` | Lint rules, fixtures and timing (§4) |
| `errors/capture.mjs`, `errors/{css,import,bare}/` | Vite/Rolldown/Lightning CSS error shapes (§5) |

## Sources

- VanJS tutorial, [#removing-a-dom-node](https://vanjs.org/tutorial#removing-a-dom-node), [#state-val-is-immutable](https://vanjs.org/tutorial#state-val-is-immutable), [#public-interface-of-state-objects](https://vanjs.org/tutorial#public-interface-of-state-objects); [vanjs.org/advanced#why-not-dom-valued-states](https://vanjs.org/advanced#why-not-dom-valued-states)
- `vanjs-core@1.6.2`: `package.json`, `src/van.js`, `src/van.debug.js`, `src/van.d.ts`, `src/van.debug.d.ts` ([npm](https://www.npmjs.com/package/vanjs-core/v/1.6.2), [GitHub](https://github.com/vanjs-org/van))
- [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/), section "Running side-by-side with TypeScript 6.0"
- `typescript@7.0.2`: `package.json` `exports`, `dist/api/sync/api.d.ts`, `dist/api/sync/types.d.ts` (the `Diagnostic` interface)
- [TS 5.1 unrelated getter/setter types](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-1.html#unrelated-types-for-getters-and-setters)
- [Oxlint JS plugins](https://oxc.rs/docs/guide/usage/linter/js-plugins.html); `oxlint@1.97.0` `configuration_schema.json` and `--help`
- [typescript-eslint#10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940) (TS 7 support tracking, linked from the refusal message)
- `vite@8.4.2` `dist/node/index.d.ts` (`resolve.tsconfigPaths`, default `false`)
