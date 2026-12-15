# VanJS as the runtime, written in TSX through a Solofold adapter

A Page's UI runs on VanJS 1.6, and the Author writes it in TSX. A thin Solofold JSX runtime compiles each element to a `van.tags` call, so props and bindings keep VanJS semantics. React-style `onClick`, `className` and `htmlFor` are mapped. We chose VanJS by a rule fixed before measuring: among runtimes whose first-try correctness is within the best runtime's confidence interval, the smallest raw Page wins. In [Authoring format](https://github.com/abduelhamit/solofold/issues/8), Author agents built 3 Pages 5 times on each of 2 models (Sonnet 5.5 and Haiku 5.5) in every arm. All three candidates tied, and VanJS Pages were the smallest by far:

| Runtime | First try | Median Page, raw |
|---|---|---|
| Preact 11 | 30/30 | 18.4 KB |
| Solid 2.0 | 29/30 | 42.8 KB |
| VanJS | 28/30 | 7.5 KB |

VanJS cleared the confidence-interval floor (89%) by one run. TSX then scored 30/30 against 28/30 for VanJS's native tag functions. That gap isn't significant, but TSX is the format LLMs know best, and its Pages cost only ~0.6 KB raw more.

A Page's source is `src/page.tsx`, whose default export is the Page's root component. The toolchain owns mounting, so it can render the Page at load, prerender it, or hydrate it. Each component is a named export in its own `.tsx` file, next to its `.module.css`. A Page declares its render mode with `export const render = "client" | "static" | "hydrate"` in `page.tsx`. It declares its browser target with the standard `browserslist` field in `package.json`, which defaults to `baseline widely available`.

## Considered Options

- **Preact:** the only arm at 30/30, with React-familiar hooks, but its Pages are about 2.5x larger raw. The rule favors size among ties, and the margin is thin. If the eval later shows VanJS's misses are systematic, Preact is the fallback.
- **Solid 2.0:** Pages 2.3x larger again, because its client runtime ships hydration and async machinery even for a client-only Page.
- **VanJS tag functions:** native and dependency-free, but less familiar to LLMs, with no measured gain over TSX.
- **vanjs-jsx 0.2.1:** the only published JSX layer for VanJS is broken. It's missing its `jsx-runtime` file, drops boolean props such as `checked`, and sets `value` as an attribute.

## Consequences

The Companion must teach VanJS's traps, which caused most of the measured misses:

- Plain reads and component bodies run once. Bind a `State`, or wrap the read in `() => …`.
- A function child returns one node. Returning `null` removes the node for good.
- Arrays and objects in state must be replaced, not mutated.
- A `<select>`'s `value` set as an attribute selects nothing. The adapter sets it as a property instead, so the Author never meets this trap ([Companion](https://github.com/abduelhamit/solofold/issues/14)).

Solofold owns and maintains the JSX adapter and its element types.

Solofold also owns VanJS's typings, swapped in for `vanjs-core`'s own through `paths` in Solofold's base tsconfig, so two traps become type errors:

- `State<T>.val` is `DeepReadonly<T>` for both get and set, so `todos.val.push(x)` and `todos.val[0].done = true` fail to compile. The cost: passing a state value to an npm function typed `T[]` needs a copy.
- A function child must return one `Node` or primitive, so returning `null` or an array fails to compile.

A plain `.val` read that should have been a binding can't be caught by types, so the build warns on it instead. Module augmentation was rejected for the swap: TypeScript 5 and 6 report a duplicate identifier, and TypeScript 7 silently accepts it. Measured in [Diagnostic conventions: shape, wording and doc pointers of build and check output](https://github.com/abduelhamit/solofold/issues/18).
