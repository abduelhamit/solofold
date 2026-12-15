// Proof: drive the @ui-sdk/core tabs primitive from VanJS, with no adapter, under happy-dom.
// The glue is `part()` below, modeled on core's own framework-free `mount` (src/testing/mount.ts).
// It uses `@ui-sdk/core/renderer`, which upstream marks "not public API, may change with any release".
// Usage: node vanjs-tabs.mjs <dir with node_modules containing @ui-sdk/core, vanjs-core, @happy-dom/global-registrator>
import { createRequire } from "node:module"
import { join } from "node:path"
import assert from "node:assert/strict"

const dir = process.argv[2] ?? process.cwd()
const req = createRequire(join(dir, "package.json"))
const { GlobalRegistrator } = await import(req.resolve("@happy-dom/global-registrator"))
GlobalRegistrator.register()
const van = (await import(req.resolve("vanjs-core"))).default
const { tabs } = await import(req.resolve("@ui-sdk/core/tabs"))
const { attrs, bind, subscribe, applyAttrs } = await import(req.resolve("@ui-sdk/core/renderer"))
const { createAgent } = await import(req.resolve("@ui-sdk/core/agent"))
const agent = createAgent()

// --- glue (the whole VanJS binding for one primitive) ---
const part = (inst, slot, props, el) => {
  const p = inst.part(slot, props)
  const sync = () => applyAttrs(el, attrs(p))
  sync()
  subscribe(p, sync)
  queueMicrotask(() => bind(p, el)) // bind after the tree is in the page, as mount() does
  return el
}
// --- end glue ---

const { div, button, p } = van.tags
const selected = van.state("a")
const inst = tabs({ id: "t1", defaultValue: "a", loop: true, onValueChange: (v) => (selected.val = v) })
const items = ["a", "b", "c"]
document.body.append(
  part(inst, "root", {}, div(
    part(inst, "list", {}, div({ "aria-label": "Sections" },
      items.map((v) => part(inst, "tab", { value: v }, button(`Tab ${v}`))))),
    items.map((v) => part(inst, "panel", { value: v }, div(p(`Panel ${v}`)))),
  )),
  p(() => `VanJS sees: ${selected.val}`),
)
await new Promise((r) => setTimeout(r, 10))

const tabEls = [...document.querySelectorAll('[role="tab"]')]
const show = () => tabEls.map((t) => `${t.textContent}:${t.getAttribute("aria-selected")}/${t.tabIndex}`).join(" ")
console.log("roles:", document.querySelector('[role="tablist"]') ? "tablist ok" : "no tablist", tabEls.length, "tabs,", document.querySelectorAll('[role="tabpanel"]').length, "panels")
console.log("start:", show())
tabEls[0].focus()
tabEls[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }))
await new Promise((r) => setTimeout(r, 10))
console.log("after ArrowRight:", show(), "| focused:", document.activeElement?.textContent, "|", document.body.lastChild.textContent)
assert.equal(document.activeElement, tabEls[1])
assert.equal(tabEls[1].getAttribute("aria-selected"), "true")
assert.equal(selected.val, "b")
van.derive(() => inst.api.setValue(selected.val)) // VanJS -> ui-sdk direction, through the primitive's api
selected.val = "c"
await new Promise((r) => setTimeout(r, 10))
console.log("after selected.val = c:", show(), "|", document.body.lastChild.textContent)
assert.equal(selected.val, "c")
const panels = [...document.querySelectorAll('[role="tabpanel"]')]
console.log("panels hidden:", panels.map((x) => x.hidden).join(","), "| tab a controls:", tabEls[0].getAttribute("aria-controls"), "panel a labelledby:", panels[0].getAttribute("aria-labelledby"))
// The agent bridge sees the VanJS-rendered tabs too, since it reads primitive instances, not the DOM.
console.log("agent.snapshot():", JSON.stringify(agent.snapshot()))
const acted = await agent.act({ steps: [{ ref: "Sections", action: "setValue", args: ["Tab a"] }] })
console.log("agent.act setValue Tab a:", JSON.stringify(acted), "| VanJS sees:", selected.val)
assert.equal(acted.ok, true)
assert.equal(selected.val, "a")
console.log("OK")
await GlobalRegistrator.unregister()
