import van, { type ChildDom, type Props } from "vanjs-core";

type JsxProps = Props & { children?: ChildDom };

// VanJS tells a `State` by its prototype.
const stateProto = Object.getPrototypeOf(van.state(0));
const isState = (v: unknown) => Object.getPrototypeOf(v ?? 0) === stateProto;
// VanJS would set these as properties, which elements other than <label> and <output> lack for `htmlFor`.
// React spells the event "dblclick" `onDoubleClick`.
const RENAMED: Record<string, string> = { className: "class", htmlFor: "for", onDoubleClick: "ondblclick" };
// VanJS listens for the event `k.slice(2)`, so `onClick` would wait for "Click".
const ON_EVENT = /^on[A-Z]/;
// VanJS has no capture phase, so `onClickCapture` would wait for "clickcapture". "gotpointercapture" and "lostpointercapture" are real events.
const CAPTURE = /^on(?!(Got|Lost)PointerCapture$)[A-Z]\w*Capture$/;

// VanJS keeps a function child's binding by the node it returns, and a fragment's node is empty and detached once added,
// so the binding would be dropped on its first update.
const oneNode = (c: ChildDom): ChildDom =>
  typeof c !== "function"
    ? c
    : (dom?: any) => {
        const r = c(dom);
        if (r instanceof DocumentFragment) throw new Error("A function child returned a fragment: return one element");
        return r;
      };
// `as 1`: TypeScript can't type an infinite depth.
const kids = (children: ChildDom) => [children].flat(Infinity as 1).map(oneNode);

export function jsx(type: string | ((props: JsxProps) => Node), props: JsxProps): Node {
  if (typeof type === "function") return type(props);
  const { children, ...rest } = props;
  const vanProps: Props = {};
  for (const k in rest) {
    if (CAPTURE.test(k)) throw new Error(`<${type} ${k}>: capture-phase handlers aren't supported`);
    vanProps[RENAMED[k] ?? (ON_EVENT.test(k) ? k.toLowerCase() : k)] = rest[k]!;
  }
  // VanJS sets props before it appends children, and a <select> ignores a `value` that matches no option yet.
  if (type === "select" && "value" in vanProps) {
    const { value, ...withoutValue }: Record<string, any> = vanProps; // shortcut: untyped, ticket "Solofold-owned typings" types props
    const read = typeof value === "function" ? value : () => (isState(value) ? value.val : value);
    const select = van.tags.select(withoutValue, kids(children));
    const apply = () => (select.value = read());
    van.hydrate(select, () => (apply(), select));
    // Options a function child re-renders reset the selection, and may arrive after the value did.
    new MutationObserver(apply).observe(select, { childList: true, subtree: true });
    return select;
  }
  return van.tags[type]!(vanProps, kids(children));
}
export { jsx as jsxs };

// A node, not an array, so wherever a component's result goes, VanJS has bound its States and functions.
export const Fragment = ({ children }: JsxProps): Node => van.add(document.createDocumentFragment(), kids(children));
