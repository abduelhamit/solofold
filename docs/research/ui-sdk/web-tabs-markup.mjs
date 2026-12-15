// Prints what <ui-tabs> from @ui-sdk/web renders (light DOM attributes, injected <style>) under happy-dom.
// Usage: node web-tabs-markup.mjs <dir with node_modules containing @ui-sdk/web, @happy-dom/global-registrator>
import { createRequire } from "node:module"
import { join } from "node:path"

const req = createRequire(join(process.argv[2] ?? process.cwd(), "package.json"))
const { GlobalRegistrator } = await import(req.resolve("@happy-dom/global-registrator"))
GlobalRegistrator.register()
await import(req.resolve("@ui-sdk/web/tabs"))
document.body.innerHTML = `<ui-tabs default-value="a" class="x"><ui-tabs-list aria-label="Sections"><ui-tabs-tab value="a"><button>A</button></ui-tabs-tab><ui-tabs-tab value="b"><button>B</button></ui-tabs-tab></ui-tabs-list><ui-tabs-panel value="a">PA</ui-tabs-panel><ui-tabs-panel value="b">PB</ui-tabs-panel></ui-tabs>`
await new Promise((r) => setTimeout(r, 50))
console.log(document.body.innerHTML.replace(/></g, ">\n<"))
console.log("shadowRoot:", document.querySelector("ui-tabs").shadowRoot)
console.log([...document.querySelectorAll("style")].map((s) => `${s.id}: ${s.textContent}`).join("\n"))
await GlobalRegistrator.unregister()
