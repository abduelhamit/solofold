// Runs known VanJS traps against the normal or debug build under happy-dom.
// Usage: node runtime/traps.mjs normal|debug
import { Window } from "happy-dom";
const w = new Window();
for (const k of ["document", "Node", "Text", "Element", "DocumentFragment", "HTMLElement"]) globalThis[k] = w[k];
const origError = console.error;
const logged = [];
console.error = (e) => logged.push(String(e?.message ?? e));
const van = (await import(process.argv[2] === "debug" ? "vanjs-core/debug" : "vanjs-core")).default;
const { div, p, ul, li } = van.tags;
const tick = () => new Promise((r) => setTimeout(r, 0));

async function run(name, f) {
  logged.length = 0;
  let thrown;
  const root = document.createElement("div");
  document.body.append(root);
  try { await f(root); } catch (e) { thrown = e.message; }
  console.log(`## ${name}\n  html: ${root.innerHTML}\n  thrown: ${thrown ?? "-"}\n  console.error: ${logged.length ? logged.join(" | ") : "-"}`);
  root.remove();
}

await run("a1 binding returns null first, then a node", async (root) => {
  const show = van.state(false);
  van.add(root, div(() => (show.val ? p("shown") : null)));
  show.val = true; await tick();
});
await run("a2 binding returns node, then null, then node", async (root) => {
  const show = van.state(true);
  van.add(root, div(() => (show.val ? p("shown") : null)));
  show.val = false; await tick();
  show.val = true; await tick();
});
await run("a3 binding returns an array", async (root) => {
  const items = van.state(["x", "y"]);
  van.add(root, ul(() => items.val.map((i) => li(i))));
});
await run("a4 binding wrapped in an element, returns array via div", async (root) => {
  const items = van.state(["x", "y"]);
  van.add(root, () => ul(items.val.map((i) => li(i))));
  items.val = [...items.val, "z"]; await tick();
});
await run("b in-place mutation items.val.push", async (root) => {
  const items = van.state(["x"]);
  van.add(root, () => ul(items.val.map((i) => li(i))));
  items.val.push("y"); await tick();
});
await run("c static read of .val as child", async (root) => {
  const count = van.state(1);
  van.add(root, p(count.val));
  count.val = 2; await tick();
});
await run("d1 state of a state", async () => { van.state(van.state(1)); });
await run("d2 state holding a DOM node", async () => { van.state(document.createElement("p")); });
await run("d3 State<object> passed as child", async (root) => {
  const o = van.state({ a: 1 });
  van.add(root, p(o));
});
await run("d4 object as prop value", async (root) => { van.add(root, div({ style: { color: "red" } })); });
await run("d5 string as onclick handler", async (root) => { van.add(root, div({ onclick: "alert(1)" })); });
await run("d6 object as child", async (root) => { van.add(root, p({ a: 1 }, { b: 2 })); });
await run("d7 adding an already connected node", async (root) => {
  const n = p("x"); van.add(root, n); van.add(root, div(n));
});
await run("d8 van.derive with non-function", async () => { van.derive(1); });
await run("d9 binding returns a connected node", async (root) => {
  const n = p("x"); root.append(n);
  const s = van.state(0);
  van.add(root, div(() => (s.val, n)));
  s.val = 1; await tick();
});
console.error = origError;
await w.happyDOM.close();
