# VanJS 1.6 with TSX reference

VanJS is a 1 KB reactive UI library with no virtual DOM. This project compiles TSX to VanJS calls (`jsxImportSource: "solofold"`), so every JSX element is a real DOM element, created once. `van.state` holds reactive values. A `State`, or a function, passed as a child or prop re-runs when the states it reads change. Components are plain functions that return an element, and they run once.

## Imports

```tsx
import van, { type State } from "vanjs-core";
```

JSX needs no import.

## Mount

```tsx
van.add(document.getElementById("app")!, <App />);
```

## Components and props

```tsx
type Props = { label: string; count: State<number>; onPick: (n: number) => void };

function Badge({ label, count, onPick }: Props) {
  return (
    <button type="button" onClick={() => onPick(count.val)}>
      {label}: {count}
    </button>
  );
}

<Badge label="Total" count={count} onPick={pick} />;
```

A component runs once. Pass a `State` when the child should react to changes, and a plain value when it's fixed. Destructuring props is fine.

## State

```tsx
const count = van.state(0);
count.val; // read
count.val = 1; // write: the DOM bound to count updates (batched, on the next microtask)
count.val++;

const items = van.state<Item[]>([]);
items.val = [...items.val, item]; // arrays and objects: assign a new value
items.val = items.val.filter((x) => x.id !== id);
items.val = items.val.map((x) => (x.id === id ? { ...x, done: !x.done } : x));
```

Mutating `items.val.push(x)` doesn't trigger updates: the value must be a new reference.

## Binding state to the DOM

```tsx
<p>Count: {count}</p>                                  // a State child renders its value and updates
<p>{() => `${count.val} items left`}</p>               // a function child re-runs when the states it reads change
<button disabled={() => count.val === 0}>Reset</button> // a function prop re-runs too
<input value={text} />                                  // a State prop binds the DOM property
```

Plain expressions like `{count.val}` are evaluated **once**, when the element is created. To make something reactive, pass the `State` itself or wrap it in `() => ...`.

A function child must return **one** node, a string or a number. When it re-runs, it replaces its whole subtree. For a list, return the container:

```tsx
<div>{() => <ul>{items.val.map((item) => <li>{item.text}</li>)}</ul>}</div>
```

## Derived values and side effects

```tsx
const doubled = van.derive(() => count.val * 2); // a State that recomputes
doubled.val;

van.derive(() => {
  document.title = `${count.val} items`; // side effect: re-runs when count changes
});
```

## Conditionals

```tsx
<div>{() => (error.val ? <p role="alert">{error.val}</p> : "")}</div>
<div>{() => (step.val === 1 ? <Account /> : <Profile />)}</div>
```

Return `""` to show nothing. **Don't return `null` or `undefined`** from a function child: it removes the node permanently, and it never comes back.

## Events and forms

Use `onClick`, `onInput`, `onChange`, `onSubmit`, `onKeyDown`. They're native DOM events: `onInput` fires on every keystroke, and `onChange` fires on commit (blur for text, immediately for checkboxes and selects).

```tsx
const text = van.state("");

<input value={text} onInput={(e) => (text.val = e.currentTarget.value)} />
<input type="checkbox" checked={() => todo.done} onChange={() => toggle(todo.id)} />
<form
  onSubmit={(e) => {
    e.preventDefault();
    save();
  }}
>
  <button type="submit">Save</button>
</form>
<input onKeyDown={(e) => e.key === "Enter" && add()} />
```

Props are set before children are added, so a select's `value` prop has no options to match yet. Mark the option instead:

```tsx
<select onChange={(e) => (plan.val = e.currentTarget.value)}>
  {["free", "pro"].map((p) => <option value={p} selected={() => plan.val === p}>{p}</option>)}
</select>
```

## Attributes, classes and accessibility

DOM properties use their DOM names (`className` or `class`, `htmlFor` or `for`, `colSpan`, `tabIndex`). `aria-*` and `data-*` attributes take strings.

```tsx
import styles from "./List.module.css";

<li class={() => (todo.done ? `${styles.item} ${styles.done}` : styles.item)} />
<label for="email">Email</label>
<input id="email" aria-invalid={() => String(!!error.val)} aria-describedby={() => (error.val ? "email-err" : "")} />
<button aria-pressed={() => String(active.val)}>All</button>
```

## Refs

A JSX element is the DOM element itself:

```tsx
const box = (<input type="text" />) as HTMLInputElement;
box.focus(); // in an event handler
```

## Routing

Give each view its own address in the URL hash, so a link to a view can be copied and Back works:

```tsx
const route = van.state(location.hash.slice(1) || "/"); // "/" for no hash, "/settings" for #/settings
window.addEventListener("hashchange", () => (route.val = location.hash.slice(1) || "/"));

<a href="#/settings">Settings</a>                       // navigate with a link…
location.hash = "/recipes/2";                            // …or from code
<main>{() => (route.val === "/settings" ? <Settings /> : <Home />)}</main>
```

Routes start with `#/`, so a plain `#id` stays an in-page anchor. Never call `history.pushState` with a path: it throws on `file://`, where Pages are opened.

## Pitfalls

- `{count.val}` or `class={x.val ? ...}` is evaluated once. Use `{count}` or `() => ...`.
- `items.val.push(x)` doesn't update. Assign a new array.
- A function child that returns an array or `null` breaks. Return one container element, or `""`.
- A component body runs once: code in it isn't re-run on state changes.
- `<select value={x}>` selects nothing. Use `selected` on each `<option>`.
- Re-rendering a subtree replaces its elements, including a focused input. Keep inputs outside function children that re-run while the user types.
