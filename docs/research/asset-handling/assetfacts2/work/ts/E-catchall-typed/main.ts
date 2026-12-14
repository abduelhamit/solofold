import a from "./hero.jpg?w=800"
import b from "./hero.jpg?w=400"
const s1: string = a; const s2: string = b
export { s1, s2 }
import c from "./typo-does-not-exist.jpg?w=1"
import { real } from "./real"
const n: number = c
export { n, real }
