// Writes 10 small TSX Pages-style components to lint/src. Each has 5 traps (marked TRAP) and 6 correct reads.
import { mkdirSync, writeFileSync } from "node:fs";
mkdirSync(new URL("./src/", import.meta.url), { recursive: true });
for (let i = 0; i < 10; i++) {
  writeFileSync(new URL(`./src/C${i}.tsx`, import.meta.url), `import van from "vanjs-core";

type Todo = { id: number; text: string; done: boolean; tags: string[] };
const todos${i} = van.state<Todo[]>([]);
const count${i} = van.state(${i});
const name${i} = van.state("n${i}");

export function add${i}(t: Todo) {
  todos${i}.val.push(t); // TRAP mutation
  todos${i}.val = [...todos${i}.val, t];
}

export function toggle${i}(id: number) {
  todos${i}.val[0]!.done = true; // TRAP mutation
  todos${i}.val = todos${i}.val.map((x) => (x.id === id ? { ...x, done: !x.done } : x));
}

export function C${i}() {
  const left = van.derive(() => todos${i}.val.filter((x) => !x.done).length);
  return (
    <section>
      <h2>{name${i}.val}</h2>{/* TRAP static read */}
      <p>{count${i}.val + 1}</p>{/* TRAP static read */}
      <input value={name${i}.val} />{/* TRAP static read */}
      <input value={name${i}} onInput={(e) => (name${i}.val = e.currentTarget.value)} />
      <button onClick={() => count${i}.val++}>+</button>
      <p>{() => \`\${count${i}.val} clicks\`}</p>
      <p>{left}</p>
      {() => <ul>{todos${i}.val.map((x) => <li class={() => (x.done ? "done" : "")}>{x.text}</li>)}</ul>}
      {() => <p>Count: {count${i}.val}</p>}
    </section>
  );
}
`);
}
