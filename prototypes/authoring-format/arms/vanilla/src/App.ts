import styles from "./App.module.css";

export function App(): HTMLElement {
  const h1 = document.createElement("h1");
  h1.className = styles.title;
  h1.textContent = "Hello";
  return h1;
}
