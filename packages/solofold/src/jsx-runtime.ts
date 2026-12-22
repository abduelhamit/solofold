import van, { type ChildDom, type Props } from "vanjs-core";

type JsxProps = Props & { children?: ChildDom };

// VanJS tells a `State` by its prototype.
const stateProto = Object.getPrototypeOf(van.state(0));

export function jsx(type: string | ((props: JsxProps) => ChildDom), props: JsxProps): ChildDom {
  if (typeof type === "function") return type(props);
  const { children, ...rest } = props;
  // VanJS listens for the event `k.slice(2)`, so `onClick` would wait for "Click". `className` and `htmlFor`
  // need no mapping: VanJS sets them as the DOM properties they are, which is what `class` and `for` do.
  const vanProps = Object.fromEntries(Object.entries(rest).map(([k, v]) => [/^on[A-Z]/.test(k) ? k.toLowerCase() : k, v]));
  // VanJS sets props before it appends children, and a <select> ignores a `value` that matches no option yet.
  if (type === "select" && "value" in vanProps) {
    const { value, ...others }: Record<string, any> = vanProps; // shortcut: untyped, ticket "Solofold-owned typings" types props
    const read = typeof value === "function" ? value : Object.getPrototypeOf(value ?? 0) === stateProto ? () => value.val : () => value;
    const select = van.tags.select(others, children);
    van.hydrate(select, (dom) => ((dom.value = read()), dom));
    return select;
  }
  return van.tags[type]!(vanProps, children);
}
export { jsx as jsxs };

// VanJS flattens arrays among an element's children.
export const Fragment = ({ children }: JsxProps) => children;
