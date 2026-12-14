// Edge case: a spread copy carries the readonly nested array back into the setter.
import van from "vanjs-core";
type Todo = { id: number; text: string; done: boolean; tags: string[] };
const todos = van.state<Todo[]>([]);
export const retag = (id: number) => {
  todos.val = todos.val.map((x) => (x.id === id ? { ...x, tags: [...x.tags, "new"] } : x));
};
