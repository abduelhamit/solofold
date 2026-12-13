import { useState } from "preact/hooks";
import products from "./data/products.json";
import styles from "./App.module.css";

type P = (typeof products)[number];
type Key = "name" | "category" | "price" | "stock";
const cols: [Key, string][] = [["name", "Name"], ["category", "Category"], ["price", "Price"], ["stock", "Stock"]];
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const cats = [...new Set(products.map((p) => p.category))].sort();

export function App() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 } | null>(null);
  let rows: P[] = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) && (!cat || p.category === cat));
  if (sort) {
    const { key, dir } = sort;
    rows = [...rows].sort((a, b) => {
      const x = a[key], y = b[key];
      return dir * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y)));
    });
  }
  return (
    <main>
      <h1 class={styles.title}>Products</h1>
      <label>Search <input type="search" value={q} onInput={(e) => setQ(e.currentTarget.value)} /></label>
      <label>
        Category
        <select value={cat} onChange={(e) => setCat(e.currentTarget.value)}>
          <option value="">All categories</option>
          {cats.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <p>Showing {rows.length} of {products.length} products</p>
      <table>
        <thead>
          <tr>
            {cols.map(([k, label]) => (
              <th key={k} aria-sort={sort?.key === k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                <button type="button" onClick={() => setSort(sort?.key === k ? { key: k, dir: sort.dir === 1 ? -1 : 1 } : { key: k, dir: 1 })}>{label}</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={4}>No products match</td></tr>
          ) : (
            rows.map((p) => (
              <tr key={p.id}><td>{p.name}</td><td>{p.category}</td><td>{usd.format(p.price)}</td><td>{p.stock}</td></tr>
            ))
          )}
        </tbody>
      </table>
    </main>
  );
}
