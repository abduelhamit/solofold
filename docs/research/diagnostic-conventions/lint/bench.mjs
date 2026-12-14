// Median wall time of each lint command over N runs (default 10), from lint/.
import { execFileSync } from "node:child_process";
const N = Number(process.argv[2] ?? 10);
const cmds = {
  "eslint + @typescript-eslint/parser + van rules": ["node_modules/.bin/eslint", ["src"]],
  "oxlint + van JS plugin": ["node_modules/.bin/oxlint", ["src"]],
  "oxlint, built-in defaults only (no JS plugin)": ["node_modules/.bin/oxlint", ["-c", ".oxlintrc.builtin.json", "src"]],
};
for (const [name, [bin, args]] of Object.entries(cmds)) {
  const ms = [];
  for (let i = 0; i < N; i++) {
    const t = performance.now();
    try { execFileSync(bin, args, { stdio: "ignore" }); } catch {}
    ms.push(performance.now() - t);
  }
  ms.sort((a, b) => a - b);
  console.log(`${name}: median ${Math.round(ms[N >> 1])} ms (min ${Math.round(ms[0])}, max ${Math.round(ms.at(-1))})`);
}
