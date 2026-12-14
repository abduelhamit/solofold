// Experiment for 2(c): brand primitive .val reads so the JSX child type can reject them.
export * from "../strict/van-v2.d.ts"
import type { DeepReadonly, ChildDom, Van as V2Van } from "../strict/van-v2.d.ts"
export declare const read: unique symbol
export type Read<T> = T extends string | number | boolean | bigint ? T & { readonly [read]?: true } : T
export interface State<T> {
  get val(): Read<DeepReadonly<T>>
  set val(v: DeepReadonly<T>)
  readonly oldVal: DeepReadonly<T>
  readonly rawVal: DeepReadonly<T>
}
declare function state<T>(): State<T>
declare function state<T>(initVal: T): State<T>
export interface Van extends Omit<V2Van, "state" | "derive"> {
  readonly state: typeof state
  readonly derive: <T>(f: () => T) => State<T>
}
declare const van: Van
export default van
export type { ChildDom }
