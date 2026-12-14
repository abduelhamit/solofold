import van from "vanjs-core";
const count = van.state(0);
const items = van.state(["a"]);
export const C1 = () => <p>{count.val}</p>;            // static read: want an error
export const C2 = () => <p>{items.val.length}</p>;     // static read via a derived primitive
export const C3 = () => <p>{() => count.val}</p>;      // binding: must pass
export const C4 = () => <div>{() => <p>Count: {count.val}</p>}</div>; // idiomatic read inside a binding: must pass
export const C5 = () => <p>{count.val + 1}</p>;        // static read via arithmetic
