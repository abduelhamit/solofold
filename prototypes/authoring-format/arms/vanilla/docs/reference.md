# Vanilla TypeScript and DOM reference

This project uses no UI framework: you build the Page with the DOM APIs and strict TypeScript. This reference sets out the patterns that keep a small interactive Page correct: one state object, one `render()` that derives the DOM from it, and event handlers that change state and call `render()`.

## Creating elements

```ts
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & Record<string, unknown> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("aria-") || k.startsWith("data-") || k === "role" || k === "for") el.setAttribute(k, String(v));
    else (el as unknown as Record<string, unknown>)[k] = v;
  }
  el.append(...children);
  return el;
}

const btn = h("button", { type: "button", className: styles.primary, onclick: () => add() }, "Add");
```

Properties: `className`, `htmlFor`, `textContent`, `value`, `checked`, `disabled`, `hidden`. Use `setAttribute` for `aria-*`, `data-*` and `role`.

## Mount

```ts
const root = document.getElementById("app")!;
root.append(App());
```

## State and render

```ts
type State = { items: Item[]; filter: "all" | "active" };
const state: State = { items: [], filter: "all" };

function update(change: (s: State) => void) {
  change(state);
  render();
}

function render() {
  list.replaceChildren(...visibleItems().map(ItemRow));
  count.textContent = `${remaining()} left`;
}
```

Keep long-lived elements (inputs, containers) created once, and only replace the parts that change. Replacing an input while the user types loses focus and text.

## Derived values

Compute them in plain functions called from `render()`:

```ts
const remaining = () => state.items.filter((x) => !x.done).length;
```

## Lists

```ts
function ItemRow(item: Item): HTMLLIElement {
  const box = h("input", { type: "checkbox", checked: item.done, id: `item-${item.id}` });
  box.addEventListener("change", () => update((s) => toggle(s, item.id)));
  return h("li", {}, box, h("label", { htmlFor: box.id }, item.text));
}
list.replaceChildren(...state.items.map(ItemRow));
```

## Conditionals

```ts
error.hidden = !state.error;
error.textContent = state.error ?? "";
```

Toggle `hidden`, or swap a container's children with `replaceChildren(...)`.

## Events and forms

```ts
input.addEventListener("input", () => (state.text = input.value)); // every keystroke
select.addEventListener("change", () => update((s) => (s.plan = select.value)));
form.addEventListener("submit", (e) => {
  e.preventDefault();
  save();
});
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter") add();
});
```

Event delegation for long lists: one listener on the container, `(e.target as Element).closest("li")`.

## Attributes, classes and accessibility

```ts
import styles from "./List.module.css";

li.classList.toggle(styles.done, item.done);
label.htmlFor = "email";
input.setAttribute("aria-invalid", String(!!error));
input.setAttribute("aria-describedby", "email-err");
button.setAttribute("aria-pressed", String(active));
```

Every form control needs a label: a `<label for>` or `aria-label`.

## Side effects

Call them from `render()` or the handler that changes state:

```ts
function render() {
  document.title = `${remaining()} items`;
  // ...
}
```

## Templates for larger static markup

```ts
const tpl = document.createElement("template");
tpl.innerHTML = `<section><h2></h2><p></p></section>`;
const node = tpl.content.firstElementChild!.cloneNode(true) as HTMLElement;
node.querySelector("h2")!.textContent = title; // set text via textContent, never interpolate user data into innerHTML
```

## Typing DOM lookups

```ts
const input = root.querySelector<HTMLInputElement>("#new")!;
const target = e.target as HTMLInputElement;
```

## Pitfalls

- Forgetting to call `render()` after a state change leaves the DOM stale. Route changes through `update()`.
- Interpolating user text into `innerHTML` is an XSS bug. Use `textContent` or `h()`.
- Recreating a focused input on every render loses focus and text.
- `classList.toggle(cls, force)`: pass the boolean `force`, or it flips.
- `addEventListener` inside `render()` piles up listeners unless the element itself is recreated.
