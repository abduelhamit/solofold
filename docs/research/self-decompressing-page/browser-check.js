// Paste into the console of a page served from measure.mjs's <out-dir> (e.g. `python3 -m http.server`,
// which sends text/html without a charset). Checks every Page works, times the added decode+inflate step,
// and shows which embeddings survive a transport charset or srcdoc.
(async () => {
  const names = ["preact.min", "react18.min", "echarts.min", "bootstrap.min", "countries-50m", "photo"];
  const probe = { "preact.min": (w) => typeof w.preact, "react18.min": (w) => typeof w.ReactDOM, "echarts.min": (w) => typeof w.echarts,
    "bootstrap.min": (w) => w.document.styleSheets[0]?.cssRules.length, "countries-50m": (w) => JSON.parse(w.document.getElementById("d").textContent).type,
    photo: (w) => w.document.images[0]?.naturalWidth };
  const frame = (setup, n) => new Promise((r) => { const f = document.createElement("iframe"); setup(f);
    f.onload = () => setTimeout(() => { let v; try { v = String(probe[n](f.contentWindow)) + " cs=" + f.contentDocument.characterSet; } catch (e) { v = "error " + e; } f.remove(); r(v); }, 300);
    document.body.append(f); });
  const res = { ua: navigator.userAgent };
  for (const n of names) for (const k of ["plain", "b64", "cp1252"]) res[`works ${n}.${k}`] = await frame((f) => (f.src = `/${n}.${k}.html`), n);

  const T = new TextDecoder("windows-1252").decode(new Uint8Array(32).map((_, i) => 0x80 + i));
  const inflate = async (B) => (await new Response(new Response(B).body.pipeThrough(new DecompressionStream("deflate-raw"))).text()).length;
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1].toFixed(1);
  for (const n of names) {
    const b64 = (await (await fetch(`/${n}.b64.html`)).text()).split("<!--")[1].slice(0, -3);
    const all = new TextDecoder("windows-1252").decode(await (await fetch(`/${n}.cp1252.html`)).arrayBuffer());
    const txt = all.slice(all.lastIndexOf("<!--") + 4, -3);
    const tb = [], tc = [];
    for (let i = 0; i < 7; i++) {
      let t = performance.now();
      await inflate(Uint8Array.from(atob(b64), (c) => c.charCodeAt()));
      tb.push(performance.now() - t);
      t = performance.now();
      const b = []; let e = 0;
      for (const c of txt) { let x = c.charCodeAt(); x > 255 && (x = x > 65532 ? 0 : 128 + T.indexOf(c)); e ? (b.push(x == 114 ? 13 : x == 103 ? 62 : x), (e = 0)) : x == 92 ? (e = 1) : b.push(x); }
      await inflate(new Uint8Array(b));
      tc.push(performance.now() - t);
    }
    res[`decode ms ${n}`] = { b64: med(tb), cp1252: med(tc) };
  }

  const bytes = async (u) => new Uint8Array(await (await fetch(u)).arrayBuffer());
  const blob = (b, type) => URL.createObjectURL(new Blob([b], { type }));
  const c = await bytes("/react18.min.cp1252.html"), b = await bytes("/react18.min.b64.html");
  res["cp1252 served charset=utf-8"] = await frame((f) => (f.src = blob(c, "text/html;charset=utf-8")), "react18.min");
  res["cp1252 srcdoc (host read file as UTF-8)"] = await frame((f) => (f.srcdoc = new TextDecoder().decode(c)), "react18.min");
  res["b64 served charset=utf-8"] = await frame((f) => (f.src = blob(b, "text/html;charset=utf-8")), "react18.min");
  res["b64 srcdoc"] = await frame((f) => (f.srcdoc = new TextDecoder().decode(b)), "react18.min");
  console.table(res);
})();
