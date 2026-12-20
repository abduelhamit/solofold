// shortcut: intrinsic elements and function components only, ticket "JSX adapter" completes it.
import van, { type ChildDom, type Props } from "vanjs-core";

type JsxProps = Props & { children?: ChildDom };

export function jsx(type: string | ((props: JsxProps) => Node), props: JsxProps): Node {
  if (typeof type === "function") return type(props);
  const { children, ...rest } = props;
  return van.tags[type]!(rest, children);
}
export { jsx as jsxs };
