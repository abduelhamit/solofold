// PROTOTYPE runner (copied from prototype/authoring-format): one isolated Author session per (model, arm, task, trial),
// then hidden grading and a source-level classification of the routing mechanism.
// usage: node run.mjs [--arms a,b] [--tasks recipes,recipes-nocue] [--results file.jsonl] [--only model/arm/task/trial] [--concurrency 4] | --regrade <task>
// Resumable: skips any run already in results/runs.jsonl.
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, statSync, globSync } from "node:fs";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
import { join } from "node:path";
import { parseArgs } from "node:util";

const exec = promisify(execFile);
const here = import.meta.dirname;
const { values: args } = parseArgs({ options: { only: { type: "string" }, regrade: { type: "string" }, arms: { type: "string" }, tasks: { type: "string" }, results: { type: "string", default: "runs.jsonl" }, concurrency: { type: "string", default: "4" } } });

const WORK = process.env.WORK_DIR; // outside the repo, so an Author can't see the graders or other arms
if (!WORK) throw new Error("WORK_DIR is not set");
const MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"];
const ARMS = args.arms?.split(",") ?? ["none", "pattern", "helper"];
const TASKS = args.tasks?.split(",") ?? ["recipes"];
const TRIALS = 5;
const RESULTS = join(here, "results", args.results);
mkdirSync(join(here, "results"), { recursive: true });

const done = new Set(existsSync(RESULTS) ? readFileSync(RESULTS, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l).id) : []);
const jobs = [];
for (const model of MODELS) for (const arm of ARMS) for (const task of TASKS) for (let trial = 1; trial <= TRIALS; trial++) {
  const id = `${model}/${arm}/${task}/${trial}`;
  if (!done.has(id) && (!args.only || id === args.only)) jobs.push({ id, model, arm, task, trial });
}
console.log(`${jobs.length} runs to do`);

const BASH_OK = ["pnpm build", "pnpm run build", "ls", "cat", "head", "tail", "find", "grep", "wc", "echo"];
const claudeArgs = (model) => [
  "-p", "--model", model, "--output-format", "stream-json", "--verbose",
  "--setting-sources", "project", "--strict-mcp-config", "--no-session-persistence",
  "--permission-mode", "dontAsk", "--max-budget-usd", "3",
  // Without this, one denied compound command convinces the Author that Bash is off and it never builds.
  "--append-system-prompt", `Bash is restricted in this session: only ${BASH_OK.join(", ")} are allowed, alone or chained. Any other program is denied; a denial means only that command was refused, not that Bash is unavailable. Create and edit files with the Write and Edit tools.`,
  "--allowedTools", "Read", "Write", "Edit", "Glob", "Grep", ...BASH_OK.flatMap((c) => [`Bash(${c})`, `Bash(${c} *)`]),
  "--disallowedTools", "WebFetch", "WebSearch", "Agent", "Skill", "NotebookEdit",
];

// Streams the session to transcript.jsonl and counts the `pnpm build` calls that actually ran.
function runClaude(job, cwd, prompt) {
  return new Promise((resolve) => {
    const child = spawn("claude", claudeArgs(job.model), { cwd, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    const timer = setTimeout(() => child.kill("SIGTERM"), 20 * 60_000);
    child.on("close", (code) => {
      clearTimeout(timer);
      writeFileSync(join(cwd, "transcript.jsonl"), out);
      const msgs = out.split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
      const result = msgs.findLast((m) => m.type === "result");
      if (!result) return resolve({ is_error: true, parse_error: true, code, stderr: err.slice(-2000) });
      const buildCalls = new Set(msgs.flatMap((m) => (m.type === "assistant" ? m.message.content : []))
        .filter((c) => c.type === "tool_use" && c.name === "Bash" && /pnpm (run )?build/.test(c.input.command)).map((c) => c.id));
      const builds = msgs.flatMap((m) => (m.type === "user" && Array.isArray(m.message.content) ? m.message.content : []))
        .filter((c) => c.type === "tool_result" && buildCalls.has(c.tool_use_id) && !JSON.stringify(c.content).includes("has been denied")).length;
      resolve({ ...result, builds_attempted: buildCalls.size, builds_ran: builds });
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

// Builds the Page in cwd and runs the task's hidden checks.
async function grade(cwd, task) {
  const { stdout } = await exec(join(here, "grade.sh"), [cwd, task], { maxBuffer: 64 << 20 }).catch((e) => e);
  const report = JSON.parse(stdout || '{"build":false}');
  let checks = { build: report.build !== false, passed: 0, total: 0, failed: [] };
  if (checks.build) {
    const tests = report.suites.flatMap((s) => s.specs).flatMap((sp) => sp.tests.map((t) => ({ title: sp.title, r: t.results.at(-1) })));
    checks.total = tests.length;
    checks.passed = tests.filter((t) => t.r?.status === "passed").length;
    const msg = (e) => e.message.replace(/\x1b\[[0-9;]*m/g, "").split("\n").filter(Boolean).slice(0, 8).join(" | ");
    checks.failed = tests.filter((t) => t.r?.status !== "passed").map((t) => `${t.title}: ${(t.r?.errors ?? []).map(msg).join(" || ") || t.r?.status}`);
  }
  const page = join(cwd, "dist", "index.html");
  return {
    correct: checks.build && checks.total > 0 && checks.passed === checks.total,
    checks,
    size: checks.build && existsSync(page) && statSync(page).size ? sizes(page) : null,
  };
}

// Routing mechanism from the Author's source (src/ only; the helper arm's lib/route.ts doesn't count).
function mechanism(cwd, arm) {
  const src = globSync("src/**/*.{ts,tsx}", { cwd }).map((f) => readFileSync(join(cwd, f), "utf8")).join("\n")
    .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""); // comments ("pushState is not reliable on file://") don't count
  const f = {
    helper: /from\s+["']solofold\/route["']/.test(src),
    hash: /location\.hash|hashchange|href=\{?\s*[`"']#\/?[\w$]/.test(src),
    pushState: /history\.(pushState|replaceState)/.test(src),
    popstate: /popstate/.test(src),
    search: /location\.search|URLSearchParams/.test(src),
    pathname: /location\.pathname/.test(src),
  };
  const base = JSON.parse(readFileSync(join(here, "arms", arm, "package.json"), "utf8"));
  const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8"));
  const added = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((d) => !(d in { ...base.dependencies, ...base.devDependencies }));
  const kind = f.helper || f.hash ? (f.pushState ? "hash+pushState" : "hash") : f.pushState ? "pushState" : f.search || f.pathname || f.popstate ? "other" : "none";
  return { kind, ...f, deps_added: added };
}

async function runOne(job) {
  const cwd = join(WORK, job.id.replaceAll("/", "__"));
  if (existsSync(cwd)) throw new Error(`${cwd} exists: a previous attempt crashed; remove it to retry`);
  await exec("cp", ["-cR", join(here, "arms", job.arm), cwd]);
  await exec("rm", ["-rf", join(cwd, "dist")]);
  const prompt = `Start by reading AGENTS.md.\n\n${readFileSync(join(here, "tasks", `${job.task}.md`), "utf8")}`;
  const started = Date.now();
  const author = await runClaude(job, cwd, prompt);
  const wall_ms = Date.now() - started;

  const graded = await grade(cwd, job.task);
  const row = {
    id: job.id, model: job.model, arm: job.arm, task: job.task, trial: job.trial,
    ...graded,
    mechanism: mechanism(cwd, job.arm),
    author: {
      builds_attempted: author.builds_attempted, builds_ran: author.builds_ran,
      is_error: author.is_error, subtype: author.subtype, num_turns: author.num_turns, cost_usd: author.total_cost_usd,
      duration_ms: author.duration_ms, wall_ms, usage: author.usage, permission_denials: (author.permission_denials ?? []).map((d) => JSON.stringify(d.tool_input ?? d).slice(0, 300)),
      parse_error: author.parse_error, stderr: author.stderr,
    },
    workdir: cwd,
  };
  appendFileSync(RESULTS, JSON.stringify(row) + "\n");
  console.log(`${job.id}: ${row.correct ? "PASS" : "fail"} ${row.checks.passed}/${row.checks.total} ${row.mechanism.kind} builds=${author.builds_ran} raw=${row.size?.raw ?? "-"} $${author.total_cost_usd?.toFixed(3) ?? "?"} turns=${author.num_turns ?? "?"}`);
}

// --regrade <task>: re-run the (fixed) hidden checks on that task's existing Pages; Author sessions are kept.
if (args.regrade) {
  const rows = readFileSync(RESULTS, "utf8").trim().split("\n").map((l) => JSON.parse(l));
  for (const r of rows.filter((r) => r.task === args.regrade)) {
    const before = r.correct;
    Object.assign(r, await grade(r.workdir, r.task));
    if (before !== r.correct) console.log(`${r.id}: ${before ? "PASS" : "fail"} -> ${r.correct ? "PASS" : "fail"}`);
  }
  writeFileSync(RESULTS, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  process.exit(0);
}

const queue = [...jobs];
await Promise.all(
  Array.from({ length: Number(args.concurrency) }, async () => {
    for (let job; (job = queue.shift()); ) await runOne(job).catch((e) => console.error(`${job.id}: harness error`, e.message));
  }),
);
