// Patterns the deep-readonly getter must keep accepting.
import van from "vanjs-core";
type Todo = { id: number; text: string; done: boolean; tags: string[] };
const todos = van.state<Todo[]>([]);
const count = van.state(0);
const name = van.state("");
export function ok(t: Todo) {
  todos.val = [...todos.val, t];
  todos.val = todos.val.filter((x) => !x.done);
  todos.val = todos.val.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x));
  count.val++;
  count.val += 1;
  const left = van.derive(() => todos.val.filter((x) => !x.done).length);
  return (
    <div>
      <input value={name} onInput={(e) => (name.val = e.currentTarget.value)} />
      <p>{left}</p>
      <ul>{() => <ul>{todos.val.map((x) => <li>{x.text}</li>)}</ul>}</ul>
    </div>
  );
}
