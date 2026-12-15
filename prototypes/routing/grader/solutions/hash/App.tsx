// Reference (should pass): hash routing, the pattern arm's 2 lines.
import van from "vanjs-core";

const RECIPES: Record<string, { name: string; items: string[] }> = {
  pancakes: { name: "Pancakes", items: ["flour", "milk", "eggs"] },
  "tomato-soup": { name: "Tomato Soup", items: ["tomatoes", "onion", "stock"] },
  guacamole: { name: "Guacamole", items: ["avocados", "lime", "salt"] },
};
const route = van.state(location.hash.slice(1) || "/");
window.addEventListener("hashchange", () => (route.val = location.hash.slice(1) || "/"));

function View() {
  const r = route.val;
  if (r === "/settings") return <section><h1>Settings</h1><label><input type="checkbox" /> Metric units</label></section>;
  const recipe = RECIPES[r.replace("/recipes/", "")];
  if (recipe) return <section><h1>{recipe.name}</h1><ul>{recipe.items.map((i) => <li>{i}</li>)}</ul></section>;
  return <section><h1>Recipes</h1><ul>{Object.entries(RECIPES).map(([id, x]) => <li><a href={`#/recipes/${id}`}>{x.name}</a></li>)}</ul></section>;
}

export function App() {
  return <div><nav><a href="#/">Recipes</a> <a href="#/settings">Settings</a></nav><main>{() => View()}</main></div>;
}
