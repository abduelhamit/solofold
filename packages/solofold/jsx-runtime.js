// Just enough for intrinsic elements and function components; ticket "JSX adapter" completes it.
import van from "vanjs-core";

export function jsx(type, props) {
  if (typeof type === "function") return type(props);
  const { children, ...rest } = props;
  return van.tags[type](rest, children);
}
export { jsx as jsxs };
