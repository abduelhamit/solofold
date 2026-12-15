// Classifies how Authors used localStorage in the prototype/authoring-format todo runs.
// Usage: extract prototypes/authoring-format from origin/prototype/authoring-format, untar
// results/runs-artifacts.tar.gz into <results>/a1 and results/jsx-runs-artifacts.tar.gz
// into <results>/a2, then: node analyze-todo-runs.mjs <results>
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const results = process.argv[2];
const verdicts = new Map();
for (const f of ["runs.jsonl", "jsx-runs.jsonl"])
  for (const l of readFileSync(join(results, f), "utf8").trim().split("\n")) {
    const r = JSON.parse(l);
    if (r.task === "todo") verdicts.set(`${f}:${r.model}__${r.arm}__${r.task}__${r.trial}`, r);
  }

// Ranges [start, end) of every `try { ... }` body, by brace matching (sources have no braces in strings near try).
function tryRanges(src) {
  const out = [];
  for (const m of src.matchAll(/\btry\s*\{/g)) {
    let depth = 0;
    for (let i = m.index + m[0].length - 1; i < src.length; i++) {
      if (src[i] === "{") depth++;
      else if (src[i] === "}" && --depth === 0) { out.push([m.index, i]); break; }
    }
  }
  return out;
}
const inTry = (ranges, i) => ranges.some(([s, e]) => i > s && i < e);
const allIn = (src, re, ranges) => [...src.matchAll(re)].every((m) => inTry(ranges, m.index));

const rows = [];
for (const [dir, jsonl] of [["a1", "runs.jsonl"], ["a2", "jsx-runs.jsonl"]]) {
  for (const run of readdirSync(join(results, dir)).filter((d) => d.includes("__todo__")).sort()) {
    const srcDir = join(results, dir, run, "src");
    const src = readdirSync(srcDir, { recursive: true }).filter((f) => /\.tsx?$/.test(f))
      .map((f) => readFileSync(join(srcDir, f), "utf8")).join("\n");
    const ranges = tryRanges(src);
    const consts = Object.fromEntries([...src.matchAll(/const\s+(\w+)\s*=\s*["'`]([^"'`]+)["'`]/g)].map((m) => [m[1], m[2]]));
    const keys = new Set([...src.matchAll(/(?:getItem|setItem|removeItem)\(\s*(?:["'`]([^"'`]+)["'`]|(\w+))/g)]
      .map((m) => m[1] ?? consts[m[2]] ?? `<${m[2]}>`));
    const v = verdicts.get(`${jsonl}:${run}`);
    rows.push({
      run: `${dir}/${run}`,
      correct: v?.correct,
      failed: v?.checks.failed.map((s) => s.split(":")[0]) ?? [],
      keys: [...keys],
      readGuarded: allIn(src, /localStorage\.getItem/g, ranges),
      writeGuarded: allIn(src, /localStorage\.setItem/g, ranges),
      parseGuarded: allIn(src, /JSON\.parse/g, ranges),
      validatesShape: /Array\.isArray/.test(src),
      featureDetect: /typeof\s+localStorage|["']localStorage["']\s+in\s+window/.test(src),
    });
  }
}

const n = rows.length;
const count = (k) => rows.filter((r) => r[k]).length;
const byArm = {};
for (const r of rows) {
  const arm = r.run.split("__")[1];
  byArm[arm] ??= { runs: 0, readGuarded: 0, writeGuarded: 0, parseGuarded: 0 };
  byArm[arm].runs++;
  for (const k of ["readGuarded", "writeGuarded", "parseGuarded"]) byArm[arm][k] += r[k] ? 1 : 0;
}
const keyCounts = {};
for (const r of rows) for (const k of r.keys) keyCounts[k] = (keyCounts[k] ?? 0) + 1;
console.log(JSON.stringify({
  runs: n,
  readGuarded: count("readGuarded"), writeGuarded: count("writeGuarded"), parseGuarded: count("parseGuarded"),
  validatesShape: count("validatesShape"), featureDetect: count("featureDetect"),
  keyCounts, byArm,
  incorrect: rows.filter((r) => r.correct === false).map((r) => ({ run: r.run, failed: r.failed })),
  unguarded: rows.filter((r) => !(r.readGuarded && r.writeGuarded && r.parseGuarded)).map((r) => r.run),
}, null, 2));
