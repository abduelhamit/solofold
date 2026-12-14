// PROTOTYPE: Solofold's thin JSX runtime over VanJS. JSX compiles to van.tags calls, so props,
// State and function bindings keep VanJS semantics. React spellings (onClick, className,
// htmlFor) are mapped to what van.tags expects.
import van, { type ChildDom, type State, type StateView, read } from "vanjs-core";

type Primitive = string | number | boolean | bigint;
// A binding function must always return something renderable: VanJS drops a binding whose result is null/undefined for good.
type Unread<T> = T & { readonly [read]?: undefined };
type Child = Unread<Primitive> | Node | null | undefined | StateView<Primitive> | (() => Primitive | Node) | readonly Child[];
type Bindable<T> = T | State<T> | (() => T);
type Handler<E extends Element, Ev extends Event> = (e: Ev & { currentTarget: E }) => void;
type Events<E extends Element> = {
  onClick?: Handler<E, MouseEvent>;
  onDblClick?: Handler<E, MouseEvent>;
  onInput?: Handler<E, InputEvent>;
  onChange?: Handler<E, Event>;
  onSubmit?: Handler<E, SubmitEvent>;
  onKeyDown?: Handler<E, KeyboardEvent>;
  onKeyUp?: Handler<E, KeyboardEvent>;
  onFocus?: Handler<E, FocusEvent>;
  onBlur?: Handler<E, FocusEvent>;
  onPointerDown?: Handler<E, PointerEvent>;
  onPointerUp?: Handler<E, PointerEvent>;
  [on: `on${Lowercase<string>}`]: ((e: any) => void) | undefined;
};
type DomProps<E extends Element> = {
  [P in keyof E as E[P] extends (...a: any[]) => any ? never : P extends `on${string}` | "children" | "style" | "classList" | "dataset" ? never : P]?: Bindable<E[P]>;
};
type Attrs = {
  class?: Bindable<string>;
  for?: Bindable<string>;
  style?: Bindable<string>;
  role?: Bindable<string>;
  [aria: `aria-${string}`]: Bindable<string | undefined> | undefined;
  [data: `data-${string}`]: Bindable<string | undefined> | undefined;
  children?: Child;
};
type Props<E extends Element> = DomProps<E> & Events<E> & Attrs;

export namespace JSX {
  export type Element = globalThis.Element;
  export interface ElementChildrenAttribute {
    children: {};
  }
  export interface IntrinsicAttributes {
    key?: unknown;
  }
  export type IntrinsicElements = { [K in keyof HTMLElementTagNameMap]: Props<HTMLElementTagNameMap[K]> };
}

const rename = (k: string) => (k === "className" ? "class" : k === "htmlFor" ? "for" : /^on[A-Z]/.test(k) ? k.toLowerCase() : k);

export function jsx(type: string | ((p: any) => ChildDom), props: Record<string, unknown>): any {
  if (typeof type === "function") return type(props);
  const { children, ...rest } = props;
  const p: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rest)) p[rename(k)] = v;
  return van.tags[type]!(p as any, children as ChildDom);
}
export const jsxs = jsx;
export const jsxDEV = jsx;
// Fragments flatten into their parent: van.add accepts arrays of children.
export const Fragment = (p: { children?: ChildDom }) => p.children;
