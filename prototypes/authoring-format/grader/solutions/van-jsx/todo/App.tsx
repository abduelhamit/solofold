import van from "vanjs-core";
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
  return (
    <main>
      <h1 class={styles.title}>Todos</h1>
      <label>
        New todo <input value={text} onInput={(e) => (text.val = e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
      </label>
      <button type="button" onClick={add}>Add</button>
      <div>
        {(["All", "Active", "Completed"] as const).map((f) => (
          <button type="button" aria-pressed={() => String(filter.val === f)} onClick={() => (filter.val = f)}>{f}</button>
        ))}
      </div>
      <div>
        {() => (
          <ul>
            {todos.val
              .filter((t) => (filter.val === "All" ? true : filter.val === "Active" ? !t.done : t.done))
              .map((t) => (
                <li class={t.done ? styles.done : ""}>
                  <label>
                    <input type="checkbox" checked={t.done} onChange={() => (todos.val = todos.val.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))} />
                    {t.text}
                  </label>
                  <button type="button" aria-label={`Delete ${t.text}`} onClick={() => (todos.val = todos.val.filter((x) => x.id !== t.id))}>×</button>
                </li>
              ))}
          </ul>
        )}
      </div>
      <p>{() => (left() === 1 ? "1 item left" : `${left()} items left`)}</p>
    </main>
  );
}
