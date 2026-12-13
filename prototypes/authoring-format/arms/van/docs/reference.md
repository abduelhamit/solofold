# VanJS 1.6 reference

VanJS is a 1 KB reactive UI library with no JSX and no virtual DOM. Tag functions create real DOM elements. `van.state` holds reactive values, and functions passed as children or props re-run when the states they read change. Components are plain functions that return DOM elements.

## Imports

```ts
import van, { type State } from "vanjs-core";

const { div, h1, p, ul, li, button, input, label, form, select, option, span, table, thead, tbody, tr, th, td } = van.tags;
```

## Tag functions

```ts
div(); // <div></div>
div({ class: styles.box, id: "main" }, "text", span("child")); // props object first (optional), then children
ul(items.map((x) => li(x))); // arrays of children are flattened
```

Props are set as DOM properties when the element has one (`value`, `checked`, `disabled`, `htmlFor`). Otherwise they're set as attributes (`class`, `for`, `aria-*`, `data-*`, `role`).

## Mount

```ts
van.add(document.getElementById("app")!, App());
```

`van.add(parent, ...children)` appends children to an existing element.

## Components and props

```ts
type Props = { label: string; count: State<number>; onPick: (n: number) => void };

function Badge({ label, count, onPick }: Props) {
  return button({ type: "button", onclick: () => onPick(count.val) }, label, ": ", count);
}
```

Pass a `State` when the child should react to changes. Pass a plain value when it's fixed.

## State

```ts
const count = van.state(0);
count.val; // read
count.val = 1; // write: DOM bound to count updates (batched, on the next microtask)
count.val++;

const items = van.state<Item[]>([]);
items.val = [...items.val, item]; // arrays and objects: assign a new value
items.val = items.val.filter((x) => x.id !== id);
items.val = items.val.map((x) => (x.id === id ? { ...x, done: !x.done } : x));
```

Mutating `items.val.push(x)` doesn't trigger updates: the value must be a new reference.

## Binding state to the DOM

```ts
p("Count: ", count); // a State child renders its value and updates
p(() => `${count.val} items left`); // a function child re-runs when the states it reads change
button({ disabled: () => count.val === 0 }, "Reset"); // a function prop re-runs too
input({ value: text }); // a State prop binds the property
```

A function child may return a string, a number, or a DOM node. When it re-runs, it replaces its whole subtree:

```ts
const List = () => ul(items.val.map((item) => li(item.text)));
div(List); // pass the function itself, not List()
```

## Derived values and side effects

```ts
const doubled = van.derive(() => count.val * 2); // a State that recomputes
doubled.val;

van.derive(() => {
  document.title = `${count.val} items`; // side effect: re-runs when count changes
});
```

## Conditionals

```ts
div(() => (error.val ? p({ role: "alert" }, error.val) : ""));
div(() => (step.val === 1 ? Account() : Profile()));
```

Return `""` to show nothing. **Don't return `null` or `undefined`** from a function child: it removes the node permanently, and it never comes back.

## Events and forms

Event props are **lowercase** DOM event names prefixed with `on`: `onclick`, `oninput`, `onchange`, `onsubmit`, `onkeydown`. `onClick` would listen for an event called "Click" and never fire.

```ts
const text = van.state("");

input({ value: text, oninput: (e: Event) => (text.val = (e.target as HTMLInputElement).value) });
input({ type: "checkbox", checked: () => todo.done, onchange: () => toggle(todo.id) });
// Props are set before children are added, so a select's `value` prop has no options to match yet. Mark the option instead.
select(
  { onchange: (e: Event) => (plan.val = (e.target as HTMLSelectElement).value) },
  ["free", "pro"].map((p) => option({ value: p, selected: () => plan.val === p }, p)),
);
form(
  {
    onsubmit: (e: Event) => {
      e.preventDefault();
      save();
    },
  },
  button({ type: "submit" }, "Save"),
);
input({ onkeydown: (e: KeyboardEvent) => e.key === "Enter" && add() });
```

## Attributes, classes and accessibility

```ts
import styles from "./List.module.css";

li({ class: () => (todo.done ? `${styles.item} ${styles.done}` : styles.item) });
label({ for: "email" }, "Email");
input({ id: "email", "aria-invalid": () => String(!!error.val), "aria-describedby": () => (error.val ? "email-err" : "") });
button({ "aria-pressed": () => String(active.val) }, "All");
```

Attribute values are strings: convert booleans with `String(...)`.

## Refs

A tag function returns the element itself, so keep a reference:

```ts
const box = input({ type: "text" });
box.focus(); // in an event handler
```

## Pitfalls

- `onClick` (camelCase) never fires. Use `onclick`.
- `items.val.push(x)` doesn't update. Assign a new array.
- `div(List())` renders once. `div(List)` or `div(() => ...)` re-renders on change.
- Reading `.val` outside a function binding captures it once: `p(count.val)` never updates. Use `p(count)` or `p(() => count.val)`.
- A function child that returns `null` removes itself for good. Return `""`.
- `select({ value: x }, option(...))` selects nothing: props are set before the options exist. Use `selected` on each `option`.
- Re-rendering a subtree replaces its elements, including a focused input. Keep inputs outside list bindings that re-run while the user types.
