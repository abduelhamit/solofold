// Builds plain and self-decompressing Pages from minified assets and prints their sizes.
// Usage: node measure.mjs <out-dir> <asset>...   (.js -> <script>, .css -> <style>,
// .json -> <script type=application/json>, .jpg -> <img src=data:...base64>)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { deflateRawSync, inflateRawSync, gzipSync, brotliCompressSync, constants } from "node:zlib";
import assert from "node:assert/strict";

const [outDir, ...assets] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });

const wrap = (file) => {
  const b = readFileSync(file), t = b.toString("utf8");
  switch (extname(file)) {
    case ".js": return `<script>${t}</script>`;
    case ".css": return `<style>${t}</style>`;
    case ".json": return `<script type=application/json id=d>${t}</script>`;
    case ".jpg": return `<img alt="" src="data:image/jpeg;base64,${b.toString("base64")}">`;
  }
  throw new Error(`unsupported asset ${file}`);
};

// The decompressed Page replaces the shell via document.write, so HTML, CSS and JS all ride in the payload
// and inline scripts run as parser-inserted scripts (same CSP needs as a plain Page: no eval).
const tail = `document.write(await new Response(new Response(B).body.pipeThrough(new DecompressionStream("deflate-raw"))).text());document.close()`;

const b64Page = (z) => Buffer.from(
  `<!doctype html><meta charset=utf-8><script type=module>let B=Uint8Array.from(atob(document.head.lastChild.data),c=>c.charCodeAt());${tail}</script><!--${z.toString("base64")}-->`,
  "latin1");

// windows-1252: every byte decodes to a distinct code point (WHATWG Encoding), so the parsed comment text maps
// back to bytes. The parser destroys only CR (newline normalization) and NUL (-> U+FFFD); '>' could close
// the comment. Escape CR, '>' and the escape char '\' itself; NUL is recovered from U+FFFD.
const T = Buffer.from(Array.from({ length: 32 }, (_, i) => 0x80 + i)); // raw bytes 0x80..0x9F in the loader source
const escape1252 = (z) => {
  const out = [];
  for (const x of z) x === 13 ? out.push(92, 114) : x === 62 ? out.push(92, 103) : x === 92 ? out.push(92, 92) : out.push(x);
  return Buffer.from(out);
};
const cp1252Page = (z) => Buffer.concat([
  Buffer.from(`<!doctype html><meta charset=windows-1252><script type=module>let T="`, "latin1"), T,
  Buffer.from(`",b=[],e=0;for(let c of document.head.lastChild.data){let x=c.charCodeAt();x>255&&(x=x>65532?0:128+T.indexOf(c));e?(b.push(x==114?13:x==103?62:x),e=0):x==92?e=1:b.push(x)}let B=new Uint8Array(b);${tail}</script><!--`, "latin1"),
  escape1252(z),
  Buffer.from(`-->`, "latin1"),
]);

// Self-check of the escape: undoing it restores the bytes (the browser path is checked separately).
const unescape1252 = (e) => { const b = []; for (let i = 0; i < e.length; i++) e[i] === 92 ? b.push(e[++i] === 114 ? 13 : e[i] === 103 ? 62 : 92) : b.push(e[i]); return Buffer.from(b); };
{ const r = Buffer.from(Array.from({ length: 4096 }, (_, i) => (i * 7919) & 255)); assert.deepEqual(unescape1252(escape1252(r)), r); }

const gz = (b) => gzipSync(b, { level: 9 }).length;
const br = (b) => brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: b.length } }).length;
const rows = [["page", "plain raw", "plain gz", "plain br", "deflate-raw", "b64 raw", "b64 gz", "b64 br", "1252 raw", "1252 gz", "1252 br", "1252 vs plain"]];

for (const file of assets) {
  const name = basename(file, extname(file));
  const plain = Buffer.from(`<!doctype html><meta charset=utf-8><title>${name}</title>${wrap(file)}`, "utf8");
  const z = deflateRawSync(plain, { level: 9, memLevel: 9 });
  assert.deepEqual(inflateRawSync(z), plain);
  const pages = { plain, b64: b64Page(z), cp1252: cp1252Page(z) };
  for (const [k, v] of Object.entries(pages)) writeFileSync(join(outDir, `${name}.${k}.html`), v);
  const { b64, cp1252 } = pages;
  rows.push([name, plain.length, gz(plain), br(plain), z.length, b64.length, gz(b64), br(b64), cp1252.length, gz(cp1252), br(cp1252),
    `${((cp1252.length / plain.length - 1) * 100).toFixed(1)}%`]);
}
rows.push(["shell+loader only", "", "", "", 0, b64Page(Buffer.alloc(0)).length + "", "", "", cp1252Page(Buffer.alloc(0)).length + "", "", "", ""]);
console.log(rows.map((r) => `| ${r.join(" | ")} |`).join("\n").replace(/\n/, `\n|${" --- |".repeat(rows[0].length)}\n`));
