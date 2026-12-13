// PROTOTYPE runner: one isolated Author session per (model, arm, task, trial), then hidden grading.
// usage: node run.mjs [--only model/arm/task/trial] [--concurrency 4]
// Resumable: skips any run already in results/runs.jsonl.
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync, appendFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
import { join } from "node:path";
import { parseArgs } from "node:util";

const exec = promisify(execFile);
const here = import.meta.dirname;
const { values: args } = parseArgs({ options: { only: { type: "string" }, concurrency: { type: "string", default: "4" } } });

const WORK = process.env.WORK_DIR; // outside the repo, so an Author can't see the graders or other arms
if (!WORK) throw new Error("WORK_DIR is not set");
const MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"];
const ARMS = ["preact", "solid", "van", "vanilla"];
const TASKS = ["todo", "table", "form"];
const TRIALS = 5;
const RESULTS = join(here, "results", "runs.jsonl");
mkdirSync(join(here, "results"), { recursive: true });

const done = new Set(existsSync(RESULTS) ? readFileSync(RESULTS, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l).id) : []);
const jobs = [];
for (const model of MODELS) for (const arm of ARMS) for (const task of TASKS) for (let trial = 1; trial <= TRIALS; trial++) {
  const id = `${model}/${arm}/${task}/${trial}`;
  if (!done.has(id) && (!args.only || id === args.only)) jobs.push({ id, model, arm, task, trial });
}
console.log(`${jobs.length} runs to do`);

const claudeArgs = (model) => [
  "-p", "--model", model, "--output-format", "json",
  "--setting-sources", "project", "--strict-mcp-config", "--no-session-persistence",
  "--permission-mode", "dontAsk", "--max-budget-usd", "3",
  "--allowedTools", "Read", "Write", "Edit", "Glob", "Grep", "Bash(pnpm build)", "Bash(pnpm run build)", "Bash(pnpm build *)", "Bash(ls *)", "Bash(cat *)", "Bash(head *)", "Bash(tail *)",
  "--disallowedTools", "WebFetch", "WebSearch", "Agent", "Skill", "NotebookEdit",
];

function runClaude(job, cwd, prompt) {
  return new Promise((resolve) => {
    const child = spawn("claude", claudeArgs(job.model), { cwd, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    const timer = setTimeout(() => child.kill("SIGTERM"), 20 * 60_000);
    child.on("close", (code) => {
      clearTimeout(timer);
      try {
        resolve(JSON.parse(out));
      } catch {
        resolve({ is_error: true, parse_error: true, code, stdout: out.slice(-2000), stderr: err.slice(-2000) });
      }
    });
    child.stdin.end(prompt);
  });
}

function sizes(file) {
  const buf = readFileSync(file);
  return {
    raw: buf.length,
    gzip: gzipSync(buf, { level: 9 }).length,
    brotli: brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  };
}

async function runOne(job) {
  const cwd = join(WORK, job.id.replaceAll("/", "__"));
  if (existsSync(cwd)) throw new Error(`${cwd} exists: a previous attempt crashed; remove it to retry`);
  await exec("cp", ["-cR", join(here, "arms", job.arm), cwd]);
  await exec("rm", ["-rf", join(cwd, "dist")]);
  if (job.task === "table") {
    mkdirSync(join(cwd, "src", "data"), { recursive: true });
    await exec("cp", [join(here, "tasks", "data", "products.json"), join(cwd, "src", "data")]);
  }
  const prompt = `Start by reading AGENTS.md.\n\n${readFileSync(join(here, "tasks", `${job.task}.md`), "utf8")}`;
  const started = Date.now();
  const author = await runClaude(job, cwd, prompt);
  const wall_ms = Date.now() - started;

  const { stdout } = await exec(join(here, "grade.sh"), [cwd, job.task], { maxBuffer: 64 << 20 }).catch((e) => e);
  const report = JSON.parse(stdout || '{"build":false}');
  let checks = { build: report.build !== false, passed: 0, total: 0, failed: [] };
  if (checks.build) {
    const tests = report.suites.flatMap((s) => s.specs).flatMap((sp) => sp.tests.map((t) => ({ title: sp.title, r: t.results.at(-1) })));
    checks.total = tests.length;
    checks.passed = tests.filter((t) => t.r?.status === "passed").length;
    checks.failed = tests.filter((t) => t.r?.status !== "passed").map((t) => `${t.title}: ${(t.r?.error?.message ?? t.r?.status ?? "").replace(/\x1b\[[0-9;]*m/g, "").split("\n").slice(0, 4).join(" | ")}`);
  }
  const page = join(cwd, "dist", "index.html");
  const row = {
    id: job.id, model: job.model, arm: job.arm, task: job.task, trial: job.trial,
    correct: checks.build && checks.total > 0 && checks.passed === checks.total,
    checks,
    size: checks.build && existsSync(page) && statSync(page).size ? sizes(page) : null,
    author: {
      is_error: author.is_error, subtype: author.subtype, num_turns: author.num_turns, cost_usd: author.total_cost_usd,
      duration_ms: author.duration_ms, wall_ms, usage: author.usage, permission_denials: (author.permission_denials ?? []).map((d) => JSON.stringify(d.tool_input ?? d).slice(0, 300)),
      parse_error: author.parse_error, stderr: author.stderr,
    },
    workdir: cwd,
  };
  appendFileSync(RESULTS, JSON.stringify(row) + "\n");
  console.log(`${job.id}: ${row.correct ? "PASS" : "fail"} ${checks.passed}/${checks.total} raw=${row.size?.raw ?? "-"} $${author.total_cost_usd?.toFixed(3) ?? "?"} turns=${author.num_turns ?? "?"}`);
}

const queue = [...jobs];
await Promise.all(
  Array.from({ length: Number(args.concurrency) }, async () => {
    for (let job; (job = queue.shift()); ) await runOne(job).catch((e) => console.error(`${job.id}: harness error`, e.message));
  }),
);
