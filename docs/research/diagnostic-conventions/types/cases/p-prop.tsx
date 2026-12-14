import van from "vanjs-core";
const n = van.state(3);
export const P = () => <input value={n} disabled="yes" />;
