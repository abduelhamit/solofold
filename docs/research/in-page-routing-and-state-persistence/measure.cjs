// Measures storage, sandboxed-iframe storage, history/hash behavior on file:// and http://
// in Playwright's Chromium, Firefox and WebKit. Prints one JSON object per engine.
// Usage: NODE_PATH=<dir with playwright@1.64.1 in node_modules> node measure.cjs
const { chromium, firefox, webkit } = require("playwright");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "solofold-fileurl-"));
const write = (rel, html) => {
  const p = path.join(root, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, `<!DOCTYPE html><meta charset="utf-8"><title>t</title>${html}`);
  return pathToFileURL(p).href;
};

// Probes storage in the current window; returns {prop, getItem, setItem} outcomes.
const PROBE = `
function probe(name) {
  const r = {};
  let s;
  try { s = window[name]; r.prop = s === null ? "null" : typeof s; } catch (e) { r.prop = "throws " + e.name; return r; }
  try { r.getItem = JSON.stringify(s.getItem("todos")); } catch (e) { r.getItem = "throws " + e.name; }
  try { s.setItem("probe", "1"); r.setItem = "ok"; } catch (e) { r.setItem = "throws " + e.name; }
  return r;
}`;

const pageA = write("a/page.html", "");
const pageA2 = write("a/other.html", "");
const pageB = write("b/nested/page.html", "");
const routes = write(
  "routes/page.html",
  `<script>
    window.loadId = Math.random();
    window.initialHash = location.hash;
    window.events = [];
    addEventListener("hashchange", (e) => events.push("hashchange " + new URL(e.newURL).hash));
    addEventListener("popstate", () => events.push("popstate " + location.hash));
  </script><a id="lnk" href="#/clicked">go</a>`,
);

const childBody = `<script>${PROBE}
  const out = { origin: self.origin, href: location.href, local: probe("localStorage"), session: probe("sessionStorage") };
  out.inWindow = "localStorage" in window;
  try { out.typeofLocalStorage = typeof localStorage; } catch (e) { out.typeofLocalStorage = "throws " + e.name; }
  try { history.pushState(null, "", "#/x"); out.pushHash = "ok " + location.hash; } catch (e) { out.pushHash = "throws " + e.name + ": " + e.message.slice(0, 160); }
  try { history.pushState(null, "", location.href.split("#")[0] + "#/y"); out.pushAbsHash = "ok " + location.hash; } catch (e) { out.pushAbsHash = "throws " + e.name; }
  addEventListener("hashchange", () => { out.hashchange = location.hash; parent.postMessage(out, "*"); });
  try { location.hash = "#/z"; out.hashAssign = "ok " + location.hash; } catch (e) { out.hashAssign = "throws " + e.name; }
  setTimeout(() => { out.hashchange ??= "none"; parent.postMessage(out, "*"); }, 300);
</script>`;
const child = write("frames/child.html", childBody);
const frameHost = (src) =>
  `<script>window.got = {}; addEventListener("message", (e) => {
     const i = [...document.querySelectorAll("iframe")].findIndex((f) => f.contentWindow === e.source);
     got[i] = e.data;
   });</script>
   <iframe sandbox="allow-scripts" srcdoc="${childBody.replace(/"/g, "&quot;")}"></iframe>
   <iframe sandbox="allow-scripts" src="${src}"></iframe>
   <iframe sandbox="allow-scripts allow-same-origin" src="${src}"></iframe>
   <iframe srcdoc="${childBody.replace(/"/g, "&quot;")}"></iframe>`;
const frameLabels = ['sandbox="allow-scripts" srcdoc', 'sandbox="allow-scripts" src', 'sandbox="allow-scripts allow-same-origin" src', "no sandbox, srcdoc"];
const framesFile = write("frames/host.html", frameHost("child.html"));

const server = http.createServer((req, res) => {
  res.setHeader("content-type", "text/html");
  if (req.url.startsWith("/child")) return res.end(`<!DOCTYPE html>${childBody}`);
  res.end(`<!DOCTYPE html>${frameHost("/child.html")}`);
});

async function frames(page, url) {
  await page.goto(url);
  await page.waitForTimeout(1000);
  const got = await page.evaluate(() => window.got);
  return Object.fromEntries(frameLabels.map((l, i) => [l, got[i] ?? "no message (frame script did not run or post)"]));
}

async function run(type, launchOptions = {}) {
  const browser = await type.launch(launchOptions);
  const out = { engine: type.name(), version: browser.version(), launchOptions };
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  // 1. Storage on file://: availability and scoping.
  await page.goto(pageA);
  out.fileOrigin = await page.evaluate(() => ({ origin: location.origin, selfOrigin: self.origin }));
  out.fileProbe = await page.evaluate(`(() => { ${PROBE}; return { local: probe("localStorage"), session: probe("sessionStorage") }; })()`);
  await page.evaluate(() => {
    localStorage.setItem("todos", "from a/page.html");
    sessionStorage.setItem("todos", "from a/page.html");
  });
  const read = async (p) => p.evaluate(() => ({ local: localStorage.getItem("todos"), session: sessionStorage.getItem("todos") }));
  // Same tab navigations (sessionStorage is per tab, so only same-tab reads say anything about it).
  await page.goto(pageA2);
  out.sameDirSameTab = await read(page);
  await page.goto(pageB);
  out.otherDirSameTab = await read(page);
  // New tab, same context (localStorage only).
  const p2 = await ctx.newPage();
  await p2.goto(pageB);
  out.otherDirNewTab = await read(p2);
  await p2.goto(pageA);
  out.sameFileNewTab = await read(p2);
  await p2.close();

  // 3. History API on file://.
  await page.goto(routes);
  const hist = {};
  for (const [label, url] of [["hash only", "#/x"], ["query only", "?q=1"], ["other file name", "other.html"], ["same file name + hash", "page.html#/y"], ["absolute same URL + hash", null]]) {
    hist[label] = await page.evaluate((u) => {
      const target = u ?? location.href.split("#")[0] + "#/abs";
      try { history.pushState(null, "", target); return "ok -> " + location.href.split("/").pop(); }
      catch (e) { return "throws " + e.name + ": " + e.message.slice(0, 120); }
    }, url);
    await page.goto(routes);
  }
  out.pushState = hist;
  out.pushStateFiresHashchange = await page.evaluate(async () => {
    history.pushState(null, "", "#/p");
    await new Promise((r) => setTimeout(r, 100));
    return events.slice();
  });
  await page.goto(routes);
  out.hashAssign = await page.evaluate(async () => {
    location.hash = "#/x";
    await new Promise((r) => setTimeout(r, 100));
    return events.slice();
  });
  await page.goto(routes);
  await page.click("#lnk");
  await page.waitForTimeout(100);
  out.anchorClick = await page.evaluate(() => ({ events: events.slice(), hash: location.hash }));
  await page.goBack();
  await page.waitForTimeout(100);
  out.backAfterClick = await page.evaluate(() => ({ events: events.slice(), hash: location.hash }));

  // 4. page.goto with a hash.
  const fresh = await ctx.newPage();
  await fresh.goto(routes + "#/settings");
  const first = await fresh.evaluate(() => ({ initialHash, loadId, events: events.slice() }));
  const t0 = Date.now();
  const resp = await fresh.goto(routes + "#/other");
  const ms = Date.now() - t0;
  await fresh.waitForTimeout(100);
  const second = await fresh.evaluate(() => ({ initialHash, loadId, hash: location.hash, events: events.slice() }));
  const resp3 = await fresh.goto(routes + "#/other");
  const third = await fresh.evaluate(() => ({ initialHash, loadId, events: events.slice() }));
  out.gotoHash = {
    firstInitialHash: first.initialHash,
    secondGotoReloaded: first.loadId !== second.loadId,
    secondGotoResponseNull: resp === null,
    secondGotoMs: ms,
    afterSecond: { hash: second.hash, events: second.events },
    sameHashAgainReloaded: third.loadId !== second.loadId,
    sameHashAgainResponseNull: resp3 === null,
    afterThird: third.events,
  };
  await fresh.close();

  // 2. Sandboxed iframes, hosted on file:// and http://.
  out.framesOnFile = await frames(page, framesFile);
  const port = server.address().port;
  out.framesOnHttp = await frames(page, `http://localhost:${port}/host.html`);

  await browser.close();
  return out;
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  console.log(JSON.stringify({ frameOrder: frameLabels, root }));
  const runs = [[chromium], [firefox], [webkit],
    // Playwright's Firefox ships its own default prefs; pin the file-origin pref both ways.
    [firefox, { firefoxUserPrefs: { "security.fileuri.strict_origin_policy": true } }],
    [firefox, { firefoxUserPrefs: { "security.fileuri.strict_origin_policy": false } }]];
  for (const [t, opts] of runs) {
    try { console.log(JSON.stringify(await run(t, opts), null, 1)); }
    catch (e) { console.log(JSON.stringify({ engine: t.name(), launchOptions: opts, error: String(e) })); }
  }
  server.close();
})();
