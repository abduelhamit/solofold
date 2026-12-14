import van from "vanjs-core";
type Todo = { id: number; text: string; done: boolean; tags: string[] };
const todos = van.state<Todo[]>([]);
export function add(t: Todo) {
  todos.val.push(t);
}
export function toggle(i: number) {
  todos.val[0]!.done = true;
  todos.val[i]!.tags.push("x");
  todos.val.sort((a, b) => a.id - b.id);
}
