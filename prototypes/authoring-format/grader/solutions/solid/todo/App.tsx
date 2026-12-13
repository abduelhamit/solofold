import { createSignal, createEffect, createStore, For, snapshot } from "solid-js";
import styles from "./App.module.css";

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
  const [state, setState] = createStore({ todos: load() });
  const [text, setText] = createSignal("");
  const [filter, setFilter] = createSignal<Filter>("All");
  createEffect(
    () => JSON.stringify(snapshot(state.todos)),
    (json) => localStorage.setItem(KEY, json),
  );
  const add = () => {
    const t = text().trim();
    if (!t) return;
    setState((s) => {
      s.todos.push({ id: crypto.randomUUID(), text: t, done: false });
    });
    setText("");
  };
  const left = () => state.todos.filter((t) => !t.done).length;
  const shown = () => state.todos.filter((t) => (filter() === "All" ? true : filter() === "Active" ? !t.done : t.done));
  return (
    <main>
      <h1 class={styles.title}>Todos</h1>
      <label>
        New todo <input value={text()} onInput={(e) => setText(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
      </label>
      <button type="button" onClick={add}>Add</button>
      <div>
        <For each={["All", "Active", "Completed"] as Filter[]}>
          {(f) => <button type="button" aria-pressed={filter() === f ? "true" : "false"} onClick={() => setFilter(f)}>{f}</button>}
        </For>
      </div>
      <ul>
        <For each={shown()}>
          {(t) => (
            <li class={{ [styles.done]: t.done }}>
              <label>
                <input
                  type="checkbox"
                  checked={t.done}
                  onChange={() =>
                    setState((s) => {
                      const x = s.todos.find((x) => x.id === t.id);
                      if (x) x.done = !x.done;
                    })
                  }
                />
                {t.text}
              </label>
              <button type="button" aria-label={`Delete ${t.text}`} onClick={() => setState((s) => ({ ...s, todos: s.todos.filter((x) => x.id !== t.id) }))}>×</button>
            </li>
          )}
        </For>
      </ul>
      <p>{left() === 1 ? "1 item left" : `${left()} items left`}</p>
    </main>
  );
}
