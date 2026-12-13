import van from "vanjs-core";
import styles from "./App.module.css";

const { h1 } = van.tags;

export function App() {
  return h1({ class: styles.title }, "Hello");
}
