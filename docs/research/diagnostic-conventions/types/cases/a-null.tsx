import van from "vanjs-core";
const open = van.state(false);
export const A = () => <div>{() => (open.val ? <p>Details</p> : null)}</div>;
