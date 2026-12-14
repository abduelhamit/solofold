import a from "./hero.jpg" with { as: "img", w: "800" }
import b from "./hero.jpg" with { w: "400", as: "img" }
import c from "./hero.jpg"
const x: string = a.url; const y: string = b.url; const z: string = c
export { x, y, z }
