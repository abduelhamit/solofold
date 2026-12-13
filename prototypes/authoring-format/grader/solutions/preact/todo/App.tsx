import { useState, useEffect } from "preact/hooks";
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
  const [todos, setTodos] = useState<Todo[]>(load);
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(todos)), [todos]);

  const add = () => {
    const t = text.trim();
    if (!t) return;
    setTodos((xs) => [...xs, { id: crypto.randomUUID(), text: t, done: false }]);
    setText("");
  };
  const left = todos.filter((t) => !t.done).length;
  const shown = todos.filter((t) => (filter === "All" ? true : filter === "Active" ? !t.done : t.done));

  return (
    <main>
      <h1 class={styles.title}>Todos</h1>
      <label>
        New todo <input value={text} onInput={(e) => setText(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
      </label>
      <button type="button" onClick={add}>Add</button>
      <div>
        {(["All", "Active", "Completed"] as const).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>
      <ul>
        {shown.map((t) => (
          <li key={t.id} class={t.done ? styles.done : undefined}>
            <label>
              <input type="checkbox" checked={t.done} onChange={() => setTodos((xs) => xs.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))} />
              {t.text}
            </label>
            <button type="button" aria-label={`Delete ${t.text}`} onClick={() => setTodos((xs) => xs.filter((x) => x.id !== t.id))}>×</button>
          </li>
        ))}
      </ul>
      <p>{left === 1 ? "1 item left" : `${left} items left`}</p>
    </main>
  );
}
