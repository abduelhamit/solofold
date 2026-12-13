import van from "vanjs-core";
import styles from "./App.module.css";

const { main, h1, label, input, button, div, ul, li, p } = van.tags;
type Todo = { id: string; text: string; done: boolean };
type Filter = "All" | "Active" | "Completed";
const KEY = "todos";
const load = (): Todo[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Todo[];
  } catch {
    return [];
  }
};

export function App() {
  const todos = van.state<Todo[]>(load());
  const text = van.state("");
  const filter = van.state<Filter>("All");
  van.derive(() => localStorage.setItem(KEY, JSON.stringify(todos.val)));
  const add = () => {
    const t = text.val.trim();
    if (!t) return;
    todos.val = [...todos.val, { id: crypto.randomUUID(), text: t, done: false }];
    text.val = "";
  };
  const left = () => todos.val.filter((t) => !t.done).length;
  return main(
    h1({ class: styles.title }, "Todos"),
    label("New todo ", input({ value: text, oninput: (e: Event) => (text.val = (e.target as HTMLInputElement).value), onkeydown: (e: KeyboardEvent) => e.key === "Enter" && add() })),
    button({ type: "button", onclick: add }, "Add"),
    div((["All", "Active", "Completed"] as const).map((f) => button({ type: "button", "aria-pressed": () => String(filter.val === f), onclick: () => (filter.val = f) }, f))),
    () =>
      ul(
        todos.val
          .filter((t) => (filter.val === "All" ? true : filter.val === "Active" ? !t.done : t.done))
          .map((t) =>
            li(
              { class: t.done ? styles.done : "" },
              label(input({ type: "checkbox", checked: t.done, onchange: () => (todos.val = todos.val.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x))) }), t.text),
              button({ type: "button", "aria-label": `Delete ${t.text}`, onclick: () => (todos.val = todos.val.filter((x) => x.id !== t.id)) }, "×"),
            ),
          ),
      ),
    p(() => (left() === 1 ? "1 item left" : `${left()} items left`)),
  );
}
