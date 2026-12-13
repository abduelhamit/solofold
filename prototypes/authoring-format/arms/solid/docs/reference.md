# Solid 2.0 reference

Solid compiles JSX to real DOM nodes and updates them with fine-grained signals. A component function runs **once**. Only the reactive reads inside JSX, memos and effects re-run. Solid 2.0 differs from Solid 1.x and from React: follow this file, not habits from either. This project compiles JSX with `jsxImportSource: "@solidjs/web"`.

## Imports

```ts
import { createSignal, createMemo, createEffect, createStore, For, Show, Switch, Match, onSettled, createContext, useContext, snapshot, type Component, type ParentComponent } from "solid-js";
import { render } from "@solidjs/web";
```

`solid-js/web` and `solid-js/store` no longer exist: use `@solidjs/web`. Stores are in `solid-js`.

## Mount

```tsx
render(() => <App />, document.getElementById("app")!);
```

## Components and props

```tsx
type Props = { label: string; count: number; onPick: (n: number) => void };

function Badge(props: Props) {
  return (
    <button type="button" onClick={() => props.onPick(props.count)}>
      {props.label}: {props.count}
    </button>
  );
}

<Badge label="Total" count={count()} onPick={pick} />;
```

- Pass **values** at the call site: `count={count()}`, not `count={count}`.
- Read `props.x` where it's used. **Never destructure props**: the destructured value never updates.

## Signals

```tsx
const [count, setCount] = createSignal(0);
count(); // read: call it
setCount(1);
setCount((c) => c + 1);
```

Writes are batched: after `setCount(1)`, `count()` still returns the old value until the microtask flush. Don't write a signal and then read it in the same handler expecting the new value; compute the new value into a local instead.

## Stores (objects and arrays)

```tsx
const [state, setState] = createStore({ todos: [] as Todo[] });

setState((s) => {
  s.todos.push({ id: crypto.randomUUID(), text, done: false }); // mutate the draft
});
setState((s) => {
  const t = s.todos.find((t) => t.id === id);
  if (t) t.done = !t.done;
});
setState((s) => ({ ...s, todos: s.todos.filter((t) => t.id !== id) })); // return a value to remove

state.todos.length; // reads are reactive, property by property
snapshot(state.todos); // plain, untracked copy: in an effect compute it does not track nested changes
```

There are no path setters (`setState("todos", 0, "done", true)` is gone): use a draft callback.

## Derived values

```tsx
const doubled = createMemo(() => count() * 2);
doubled();
const remaining = () => state.todos.filter((t) => !t.done).length; // a plain function also works
```

## Effects and lifecycle

`createEffect` takes **two** functions: a compute that tracks reads, and an apply that runs side effects. The one-argument form is an error.

```tsx
createEffect(
  () => count(),
  (value) => {
    document.title = `${value} items`;
  },
);

createEffect(
  () => JSON.stringify(state.todos), // stringifying reads, and so tracks, every nested property
  (json) => localStorage.setItem("key", json),
);

onSettled(() => {
  const id = setInterval(tick, 1000); // once after mount
  return () => clearInterval(id); // cleanup on dispose
});
```

Never write signals or stores inside a component body, memo or effect compute: write in event handlers, an effect's apply function, or `onSettled`. Never read signals at the top level of a component body: read them inside JSX, a memo or a function. Seed local state from a prop with `createSignal(() => props.initial)`.

## Lists

```tsx
<ul>
  <For each={state.todos}>
    {(todo, i) => <li>{i() + 1}. {todo.text}</li>}
  </For>
</ul>
```

`<For fallback={...}>` renders its fallback in place of the items. In the default `<For>`, `todo` is the item (a value) and `i` is an accessor. Read item fields **inside JSX**, not at the top of the callback, or they freeze. Use `<For each={...} keyed={false}>` (where `item` becomes an accessor: `item()`) for primitive lists. `Index` is gone.

## Conditionals

```tsx
<Show when={error()} fallback={<p>All good</p>}>
  {(msg) => <p role="alert">{msg()}</p>}
</Show>

<Switch>
  <Match when={step() === 1}><Account /></Match>
  <Match when={step() === 2}><Profile /></Match>
</Switch>
```

The `<Show>` function child receives an accessor: call it.

## Events and forms

Handlers are camelCase (`onClick`, `onInput`, `onChange`, `onSubmit`, `onKeyDown`) and bind once: put conditions inside the handler.

```tsx
const [text, setText] = createSignal("");

<input value={text()} onInput={(e) => setText(e.currentTarget.value)} />
<input type="checkbox" checked={todo.done} onChange={() => toggle(todo.id)} />
<select value={plan()} onChange={(e) => setPlan(e.currentTarget.value)}>
  <option value="free">Free</option>
</select>

<form
  onSubmit={(e) => {
    e.preventDefault();
    save();
  }}
>
  <button type="submit">Save</button>
</form>
```

## Attributes, classes and accessibility

Use lowercase HTML attribute names: `class`, `for`, `tabindex`. Use the object or array form for conditional classes, not string concatenation. `classList` is gone.

```tsx
import styles from "./List.module.css";

<li class={[styles.item, { [styles.done]: todo.done }]} />
<label for="email">Email</label>
<input id="email" aria-invalid={error() ? "true" : undefined} aria-describedby={error() ? "email-err" : undefined} />
<button aria-pressed={active() ? "true" : "false"}>All</button>
```

Boolean values add or remove an attribute, and `aria-*` attributes are typed as the strings `"true"`/`"false"`: write `cond() ? "true" : "false"`. `undefined` or `false` removes the attribute.

## Refs

```tsx
let input!: HTMLInputElement;
<input ref={input} />;
input.focus(); // in an event handler or onSettled
```

## Context

```tsx
const Theme = createContext<"light" | "dark">("light");
<Theme value="dark"><App /></Theme>; // the context is its own provider
const theme = useContext(Theme);
```

## Pitfalls (1.x and React habits that break)

- `createEffect(() => ...)` with one argument: error. Use `(compute, apply)`.
- `onMount` → `onSettled`. `Suspense` → `Loading`. `ErrorBoundary` → `Errored`. `mergeProps`/`splitProps` → `merge`/`omit`. `produce` → draft setters (default).
- `setX(v); x()` still returns the old value until the flush.
- Destructured props and top-level reads in a component body don't update.
- `<Comp value={signal} />` passes the function. Call it: `value={signal()}`.
