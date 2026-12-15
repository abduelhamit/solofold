// Reference (should pass): history.pushState with a query only (allowed on file://), popstate for Back.
import van from "vanjs-core";

const RECIPES: Record<string, { name: string; items: string[] }> = {
  pancakes: { name: "Pancakes", items: ["flour", "milk", "eggs"] },
  "tomato-soup": { name: "Tomato Soup", items: ["tomatoes", "onion", "stock"] },
  guacamole: { name: "Guacamole", items: ["avocados", "lime", "salt"] },
};
const read = () => new URLSearchParams(location.search).get("view") ?? "list";
const view = van.state(read());
window.addEventListener("popstate", () => (view.val = read()));
const go = (v: string) => (e: MouseEvent) => {
  e.preventDefault();
  history.pushState(null, "", `?view=${v}`);
  view.val = v;
};
const A = ({ v, label }: { v: string; label: string }) => <a href={`?view=${v}`} onClick={go(v)}>{label}</a>;

function View() {
  const v = view.val;
  if (v === "settings") return <section><h1>Settings</h1><label><input type="checkbox" /> Metric units</label></section>;
  const recipe = RECIPES[v];
  if (recipe) return <section><h1>{recipe.name}</h1><ul>{recipe.items.map((i) => <li>{i}</li>)}</ul></section>;
  return <section><h1>Recipes</h1><ul>{Object.entries(RECIPES).map(([id, x]) => <li><A v={id} label={x.name} /></li>)}</ul></section>;
}

export function App() {
  return <div><nav><A v="list" label="Recipes" /> <A v="settings" label="Settings" /></nav><main>{() => View()}</main></div>;
}
