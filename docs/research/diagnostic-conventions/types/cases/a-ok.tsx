// Patterns the stricter child type must keep accepting.
import van from "vanjs-core";
const open = van.state(false);
const items = van.state(["x", "y"]);
const count = van.state(0);
export const A = () => (
  <div>
    {() => (open.val ? <p>Details</p> : "")}
    {() => <ul>{items.val.map((i) => <li>{i}</li>)}</ul>}
    {count}
    {() => `${count.val} items`}
    text {1} {null}
    <>{[<b>a</b>, <i>b</i>]}</>
  </div>
);
