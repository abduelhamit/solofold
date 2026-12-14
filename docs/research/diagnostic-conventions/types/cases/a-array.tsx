import van from "vanjs-core";
const items = van.state(["x", "y"]);
export const A = () => <ul>{() => items.val.map((i) => <li>{i}</li>)}</ul>;
