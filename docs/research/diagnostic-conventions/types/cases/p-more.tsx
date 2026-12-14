import van from "vanjs-core";
const s = van.state("");
export const H = () => <button onClick={(e: KeyboardEvent) => console.log(e.key)}>Go</button>;
export const T = () => <input valeu={s} />;
export const X = () => <a href={() => 1}>x</a>;
