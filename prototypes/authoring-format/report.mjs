// PROTOTYPE report: pass@1 with Wilson 95% CI, cost, tokens and Page size per arm; applies the winner rule.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const rows = readFileSync(process.argv[2] ?? join(import.meta.dirname, "results", "runs.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));

const wilson = (k, n, z = 1.96) => {
  if (!n) return [0, 0];
  const p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [(c - m) / d, (c + m) / d];
};
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const median = (xs) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const tokens = (u) => (u ? u.input_tokens + u.cache_creation_input_tokens + u.cache_read_input_tokens + u.output_tokens : NaN);
const pct = (x) => `${(100 * x).toFixed(0)}%`;
const kb = (x) => (Number.isNaN(x) ? "-" : `${(x / 1000).toFixed(1)}`);

function stats(rs) {
  const k = rs.filter((r) => r.correct).length, n = rs.length;
  const sized = rs.filter((r) => r.correct && r.size);
  return {
    n, k, p: k / n, ci: wilson(k, n),
    checks: mean(rs.map((r) => (r.checks.total ? r.checks.passed / r.checks.total : 0))),
    builds: rs.filter((r) => r.checks.build).length / n,
    raw: median(sized.map((r) => r.size.raw)), gzip: median(sized.map((r) => r.size.gzip)), brotli: median(sized.map((r) => r.size.brotli)),
    cost: mean(rs.map((r) => r.author.cost_usd ?? NaN).filter((x) => !Number.isNaN(x))),
    out: mean(rs.map((r) => r.author.usage?.output_tokens).filter((x) => x != null)),
    tok: mean(rs.map((r) => tokens(r.author.usage)).filter((x) => !Number.isNaN(x))),
    turns: mean(rs.map((r) => r.author.num_turns).filter((x) => x != null)),
    min: mean(rs.map((r) => r.author.wall_ms / 60000)),
  };
}

function table(title, groups) {
  console.log(`\n## ${title}\n`);
  console.log("| group | n | pass@1 | 95% CI | checks | builds | raw KB | gzip KB | brotli KB | $/run | out tok | total tok | turns | min |");
  console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const [g, rs] of groups) {
    const s = stats(rs);
    console.log(`| ${g} | ${s.n} | ${pct(s.p)} | ${pct(s.ci[0])}–${pct(s.ci[1])} | ${pct(s.checks)} | ${pct(s.builds)} | ${kb(s.raw)} | ${kb(s.gzip)} | ${kb(s.brotli)} | ${s.cost.toFixed(2)} | ${Math.round(s.out)} | ${Math.round(s.tok)} | ${s.turns.toFixed(1)} | ${s.min.toFixed(1)} |`);
  }
}
const group = (key) => [...Map.groupBy(rows, key)].sort(([a], [b]) => a.localeCompare(b));

console.log(`# Authoring format: ${rows.length} runs`);
console.log("\nSizes are medians over correct Pages only. Tokens include cache reads.");
const noBuild = rows.filter((r) => !(r.author.builds_ran > 0));
console.log(`Runs where the Author never ran \`pnpm build\`: ${noBuild.length}${noBuild.length ? ` (${noBuild.map((r) => r.id).join(", ")})` : ""}.`);
table("By arm (both models)", group((r) => r.arm));
table("By arm and model", group((r) => `${r.arm} · ${r.model.replace("claude-", "")}`));
table("By arm and task", group((r) => `${r.arm} · ${r.task}`));

// Winner rule (fixed in advance on the ticket): among runtimes whose pass@1 is within the best runtime's
// CI, the smallest raw Page wins; token cost breaks remaining ties. The vanilla control can't win.
const cand = [...Map.groupBy(rows.filter((r) => r.arm !== "vanilla"), (r) => r.arm)].map(([arm, rs]) => ({ arm, ...stats(rs) }));
const best = cand.reduce((a, b) => (b.p > a.p ? b : a));
const tied = cand.filter((c) => c.p >= best.ci[0]);
// Compare size per task, since arms can tie on different tasks: sum of per-task median raw sizes.
const rawByTask = (arm) => ["todo", "table", "form"].map((t) => median(rows.filter((r) => r.arm === arm && r.task === t && r.correct && r.size).map((r) => r.size.raw)));
for (const c of tied) c.rawSum = rawByTask(c.arm).reduce((a, b) => a + b, 0);
tied.sort((a, b) => (Number.isNaN(a.rawSum) ? 1 : Number.isNaN(b.rawSum) ? -1 : a.rawSum - b.rawSum) || a.tok - b.tok);
console.log(`\n## Winner rule\n`);
console.log(`Best pass@1: ${best.arm} ${pct(best.p)} (CI ${pct(best.ci[0])}–${pct(best.ci[1])}).`);
console.log(`Within its CI: ${tied.map((c) => `${c.arm} (${pct(c.p)}, Σ median raw ${kb(c.rawSum)} KB, ${Math.round(c.tok)} tok)`).join(", ")}.`);
console.log(`Winner: **${tied[0].arm}**.`);
