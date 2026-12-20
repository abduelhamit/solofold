import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium, type Browser, type BrowserContext } from "playwright-core";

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
