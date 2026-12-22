import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";

// Tests run compiled, from dist/test/.
const pkg = fileURLToPath(new URL("../..", import.meta.url));

/** Copies a fixture Project to a temp dir, applies `files` over it, and links `solofold` like an install would. */
async function project(fixture: string, files: Record<string, string> = {}) {
  const dir = await mkdtemp(join(tmpdir(), "solofold-"));
  await cp(join(pkg, "test/fixtures", fixture), dir, { recursive: true });
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), text);
  }
  await mkdir(join(dir, "node_modules"));
  await symlink(pkg, join(dir, "node_modules/solofold"));
  return dir;
}

function build(dir: string) {
  return spawnSync(process.execPath, [join(pkg, "dist/src/cli.js"), "build"], { cwd: dir, encoding: "utf8" });
}

let browser: Browser;
before(async () => (browser = await chromium.launch()));
after(() => browser?.close());

async function load(dir: string, context: Browser | BrowserContext = browser) {
  const page = await context.newPage();
  await page.goto(pathToFileURL(join(dir, "dist/page.html")).href);
  return page;
}

test("BUILD-1, AUTH-1: the starter builds into exactly dist/page.html, which shows its heading at load", async () => {
  const dir = await project("starter");
  const { status, stderr } = build(dir);
  assert.equal(status, 0, stderr);
  assert.deepEqual(await readdir(join(dir, "dist")), ["page.html"]);

  const html = await readFile(join(dir, "dist/page.html"), "utf8");
  assert.doesNotMatch(html, /<script[^>]*\ssrc=/);
  assert.doesNotMatch(html, /<link[^>]*rel="?stylesheet/);
  assert.doesNotMatch(html, /\s(src|href)=/);

  const page = await load(dir);
  assert.equal(await page.locator("main > h1").textContent(), "New Page");
});

test("BUILD-2: stdout gives the Page's raw, gzip and brotli sizes", async () => {
  const dir = await project("starter");
  const { stdout } = build(dir);
  const raw = (await readFile(join(dir, "dist/page.html"))).length;
  assert.match(stdout, new RegExp(`\\b${raw} B raw, \\d+ B gzip, \\d+ B brotli`));
});

test("BUILD-3: a vite.config.ts in the Project root has no effect", async () => {
  const plain = await project("starter");
  const configured = await project("starter", {
    "vite.config.ts": `export default { plugins: [{ name: "x", buildStart() { throw new Error("vite.config.ts was read"); } }] };`,
  });
  build(plain);
  const { status, stderr } = build(configured);
  assert.equal(status, 0, stderr);
  assert.equal(await readFile(join(configured, "dist/page.html"), "utf8"), await readFile(join(plain, "dist/page.html"), "utf8"));
});

test("BUILD-4: the shell's title, lang and meta reach the Page, which gets script, styles and mount point injected", async () => {
  const dir = await project("starter", {
    "index.html": `<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8">
    <meta name="description" content="Eine Seite">
    <title>Meine Seite</title>
  </head>
  <body></body>
</html>
`,
    "src/page.css": "h1 { color: rgb(1, 2, 3); }\n",
    "src/page.tsx": `import "./page.css";\nexport default () => <main><h1>New Page</h1></main>;\n`,
  });
  assert.equal(build(dir).status, 0);

  const page = await load(dir);
  assert.equal(await page.title(), "Meine Seite");
  assert.equal(await page.locator("html").getAttribute("lang"), "de");
  assert.equal(await page.locator('meta[name="description"]').getAttribute("content"), "Eine Seite");
  assert.equal(await page.locator("h1").evaluate((h1) => getComputedStyle(h1).color), "rgb(1, 2, 3)");
});

test("AUTH-2: without `render`, the Page ships an empty mount point that is filled at load", async () => {
  const dir = await project("starter");
  build(dir);
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const page = await load(dir, noJs);
  assert.equal(await page.locator("body").evaluate((body) => body.textContent?.trim()), "");
  assert.equal(await page.locator("body > * > main > h1").count(), 0);
  await noJs.close();

  assert.equal(await (await load(dir)).locator("body > * > main > h1").count(), 1);
});

// One Page exercises the JSX adapter, built once. Its states are on `window` for the tests to change.
const JSX_PAGE = `import van from "vanjs-core";
const count = van.state(1), text = van.state("a"), done = van.state(false), choice = van.state("a"), w = van.state(1), opts = van.state(["a", "b"]);
const clicks = { react: van.state(0), van: van.state(0), dbl: van.state(0) };
Object.assign(window, { count, text, done, choice, w, opts, clicks });
const Items = () => <><li>a</li><li>b</li></>;
export default () => (
  <>
    <main>
      <ul id="items"><Items /></ul>
      <p id="state">{count}</p>
      <p id="fn">{() => count.val * 2}</p>
      <input id="text" value={text} />
      <span id="react" className="c" htmlFor="x" onClick={() => clicks.react.val++}>React</span>
      <span id="van" class="c" for="x" onclick={() => clicks.van.val++}>VanJS</span>
      <span id="dbl" onDoubleClick={() => clicks.dbl.val++}>Double</span>
      <p id="capture">{() => <b onClickCapture={() => {}} />}</p>
      <input id="unchecked" type="checkbox" checked={false} />
      <input id="checked" type="checkbox" checked={true} />
      <input id="done" type="checkbox" checked={done} />
      <select id="b" value="b"><option>a</option><option>b</option><option>c</option></select>
      <select id="choice" value={choice}><option>a</option><option>b</option><option>c</option></select>
      <div id="w" style={() => \`--w: \${w.val}px\`} />
      <select id="choice-fn" value={() => choice.val}><option>a</option><option>b</option><option>c</option></select>
      <select id="opts" value={choice}>{() => <optgroup>{opts.val.map((o) => <option>{o}</option>)}</optgroup>}</select>
      <p id="fn-fragment">{() => <><b>a</b><b>b</b></>}</p>
    </main>
    {count}
  </>
);
`;
let jsxBuilt: Promise<string> | undefined;
const jsxPage = async () => {
  const dir = await (jsxBuilt ??= project("starter", { "src/page.tsx": JSX_PAGE }).then((dir) => {
    const { status, stderr } = build(dir);
    assert.equal(status, 0, stderr);
    return dir;
  }));
  return load(dir);
};
/** Sets `window[name].val` in the Page; VanJS has updated the DOM by the next call. */
const set = (page: Page, name: string, value: unknown) =>
  page.evaluate(([name, value]) => ((window as any)[name].val = value), [name, value] as const);

test("AUTH-3: a bound State, a function child and a bound value follow their State", async () => {
  const page = await jsxPage();
  await set(page, "count", 5);
  await set(page, "text", "b");
  assert.equal(await page.locator("#state").textContent(), "5");
  assert.equal(await page.locator("#fn").textContent(), "10");
  assert.equal(await page.locator("#text").inputValue(), "b");
});

test("AUTH-4: className, htmlFor and onClick behave like class, for and onclick", async () => {
  const page = await jsxPage();
  for (const id of ["react", "van"]) {
    const span = page.locator(`#${id}`);
    assert.equal(await span.getAttribute("class"), "c", id);
    assert.equal(await span.getAttribute("for"), "x", id);
    await span.click();
  }
  assert.deepEqual(await page.evaluate(() => [(window as any).clicks.react.val, (window as any).clicks.van.val]), [1, 1]);

  await page.locator("#dbl").dblclick();
  assert.equal(await page.evaluate(() => (window as any).clicks.dbl.val), 1);
  // VanJS can't listen in the capture phase, so the handler fails loudly rather than never firing.
  assert.equal(await page.locator("#capture").innerHTML(), "");
  assert.ok((await page.consoleMessages()).some((m) => m.text().includes("<b onClickCapture>: capture-phase handlers aren't supported")));
});

test("AUTH-5: checked={false} is unchecked, checked={true} checked, and checked={done} follows done", async () => {
  const page = await jsxPage();
  assert.equal(await page.locator("#unchecked").isChecked(), false);
  assert.equal(await page.locator("#checked").isChecked(), true);
  assert.equal(await page.locator("#done").isChecked(), false);
  await set(page, "done", true);
  assert.equal(await page.locator("#done").isChecked(), true);
});

test("AUTH-6: <select value> selects its option at load, and value={choice} follows choice", async () => {
  const page = await jsxPage();
  assert.equal(await page.locator("#b").inputValue(), "b");
  await set(page, "choice", "c");
  assert.equal(await page.locator("#choice").inputValue(), "c");
  assert.equal(await page.locator("#choice-fn").inputValue(), "c");

  // Re-rendered options keep the selection, even when the value arrives before its option.
  await set(page, "opts", ["b", "c", "a"]);
  assert.equal(await page.locator("#opts").inputValue(), "c");
  await page.evaluate(() => ((window as any).choice.val = "x", (window as any).opts.val = ["a", "x"]));
  assert.equal(await page.locator("#opts").inputValue(), "x");
});

test("AUTH-8: a style function updates the custom property", async () => {
  const page = await jsxPage();
  const width = () => page.locator("#w").evaluate((div) => getComputedStyle(div).getPropertyValue("--w"));
  assert.equal(await width(), "1px");
  await set(page, "w", 7);
  assert.equal(await width(), "7px");
});

test("AUTH-9: a component returning a fragment puts its items directly into the parent", async () => {
  const page = await jsxPage();
  assert.deepEqual(await page.locator("#items").evaluate((ul) => [...ul.children].map((li) => li.outerHTML)), ["<li>a</li>", "<li>b</li>"]);

  // The Page's root is a fragment whose last item is `{count}`.
  const root = () => page.locator("#root").evaluate((root) => [[...root.children].map((el) => el.tagName), root.lastChild!.textContent]);
  assert.deepEqual(await root(), [["MAIN"], "1"]);
  await set(page, "count", 2);
  assert.deepEqual(await root(), [["MAIN"], "2"]);

  // VanJS would drop the binding on its first update, so the fragment fails loudly rather than going stale.
  assert.equal(await page.locator("#fn-fragment").innerHTML(), "");
  assert.ok((await page.consoleMessages()).some((m) => m.text().includes("A function child returned a fragment")));
});

// A property name VanJS's minified state objects keep.
const VANJS_MARKER = "_bindings";

test("AUTH-10: a Page built with document.createElement, without JSX or vanjs-core, ships no VanJS", async () => {
  const starter = await project("starter");
  build(starter);
  assert.match(await readFile(join(starter, "dist/page.html"), "utf8"), new RegExp(VANJS_MARKER));

  const dir = await project("starter", {
    "src/page.tsx": `export default () => {
  const h1 = document.createElement("h1");
  h1.textContent = "Raw DOM";
  return h1;
};
`,
  });
  assert.equal(build(dir).status, 0);
  assert.doesNotMatch(await readFile(join(dir, "dist/page.html"), "utf8"), new RegExp(VANJS_MARKER));
  assert.equal(await (await load(dir)).locator("h1").textContent(), "Raw DOM");
});

test("BUILD-1: inlined script and styles that contain their own end tags don't end the element", async () => {
  const dir = await project("starter", {
    "src/page.css": `h1::after { content: "</style>"; }\n`,
    "src/page.tsx": `import "./page.css";\nexport default () => <main><h1>{"</script>"}</h1></main>;\n`,
  });
  assert.equal(build(dir).status, 0);
  const page = await load(dir);
  assert.equal(await page.locator("h1").textContent(), "</script>");
  assert.equal(await page.locator("h1").evaluate((h1) => getComputedStyle(h1, "::after").content), `"</style>"`);
});
