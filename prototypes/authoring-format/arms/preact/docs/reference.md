# Preact 11 reference

Preact is a 4 KB React-compatible VDOM library. Components are functions that return JSX and re-run when their state changes. This project compiles JSX with `jsxImportSource: "preact"`, so no JSX import is needed. `react` and `react-dom` imports resolve to `preact/compat`.

## Imports

```ts
import { render, Fragment, createContext, type ComponentChildren } from "preact";
import { useState, useMemo, useEffect, useRef, useReducer, useId, useContext } from "preact/hooks";
import type { TargetedEvent } from "preact";
```

## Mount

```tsx
render(<App />, document.getElementById("app")!);
```

## Components and props

```tsx
type Props = { label: string; count: number; onPick: (n: number) => void; children?: ComponentChildren };

function Badge({ label, count, onPick, children }: Props) {
  return (
    <button type="button" onClick={() => onPick(count)}>
      {label}: {count} {children}
    </button>
  );
}
```

Destructuring props is fine: the component re-runs with fresh props on every render.

## State

```tsx
const [count, setCount] = useState(0);
setCount(count + 1);
setCount((c) => c + 1); // updater form, safe for consecutive updates

// Lazy initial value, computed once
const [items, setItems] = useState<Item[]>(() => load());
```

State is immutable: create new arrays and objects instead of mutating.

```ts
setItems((xs) => [...xs, item]);
setItems((xs) => xs.filter((x) => x.id !== id));
setItems((xs) => xs.map((x) => (x.id === id ? { ...x, done: !x.done } : x)));
```

Hooks must be called at the top level of a component, in the same order on every render, never inside conditions or loops.

## Derived values

Compute them during render. Use `useMemo` only when the computation is expensive.

```tsx
const visible = items.filter((x) => !x.done);
const sorted = useMemo(() => [...rows].sort(compare), [rows, compare]);
```

## Effects

```tsx
useEffect(() => {
  document.title = `${count} items`;
}, [count]); // re-runs when count changes

useEffect(() => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id); // cleanup on unmount or before re-run
}, []); // [] = once after first render
```

Effects run after render. Don't use an effect to compute derived values: compute them in render.

## Lists

```tsx
<ul>
  {items.map((item) => (
    <li key={item.id}>{item.text}</li>
  ))}
</ul>
```

Give every list item a stable `key` (an id, not the index, when items can be reordered or removed).

## Conditionals

```tsx
{error && <p role="alert">{error}</p>}
{loggedIn ? <Profile /> : <Login />}
```

Return `null` from a component to render nothing.

## Events and forms

Preact uses native DOM events. `onInput` fires on every keystroke. `onChange` fires on commit (blur, or immediately for checkboxes, radios and selects). For text fields, use `onInput`.

```tsx
const [text, setText] = useState("");

<input value={text} onInput={(e) => setText(e.currentTarget.value)} />
<input type="checkbox" checked={done} onChange={(e) => setDone(e.currentTarget.checked)} />
<select value={plan} onChange={(e) => setPlan(e.currentTarget.value)}>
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

Typed handler outside JSX:

```ts
function onInput(e: TargetedEvent<HTMLInputElement, Event>) {
  setText(e.currentTarget.value);
}
```

Keyboard: `onKeyDown={(e) => { if (e.key === "Enter") add(); }}`.

## Attributes, classes and accessibility

Use HTML attribute names: `class`, `for`, `tabindex` (`className` and `htmlFor` also work).

```tsx
import styles from "./List.module.css";

<li class={done ? `${styles.item} ${styles.done}` : styles.item} />
<label for={id}>Email</label>
<input id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} />
<button aria-pressed={active}>All</button>
```

`aria-*` attributes accept booleans and render `"true"`/`"false"`. Use `useId()` for unique ids that link labels and descriptions.

## Refs

```tsx
const inputRef = useRef<HTMLInputElement>(null);
<input ref={inputRef} />;
inputRef.current?.focus(); // in an event handler or effect
```

## Context

```tsx
const Theme = createContext<"light" | "dark">("light");
<Theme.Provider value="dark"><App /></Theme.Provider>;
const theme = useContext(Theme);
```

## Pitfalls

- `onChange` on a text input fires on blur, not per keystroke (unlike React). Use `onInput`.
- Mutating state (`items.push(x); setItems(items)`) doesn't re-render: same reference. Create a new array.
- `useState(initial)` reads `initial` only once. Later prop changes don't reset it.
- A `setX` call doesn't change `x` in the current render. Use the updater form when the next value depends on the previous one.
- Missing or index-based `key`s on reorderable lists move state onto the wrong row.
