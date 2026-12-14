import van from "vanjs-core";
const count = van.state(0);
export const C = () => <p>{count.val}</p>;
