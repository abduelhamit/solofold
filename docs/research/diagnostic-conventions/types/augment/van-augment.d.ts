// Attempt: override State<T>.val through module augmentation instead of replacing the typings.
import "vanjs-core";
declare module "vanjs-core" {
  interface State<T> {
    get val(): Readonly<T>;
    set val(v: T);
  }
}
