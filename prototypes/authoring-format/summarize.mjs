// usage: node summarize.mjs <playwright-json-report>  -> one line: build/pass counts + failures
import { readFileSync } from "node:fs";
const r = JSON.parse(readFileSync(process.argv[2], "utf8"));
if (r.build === false) { console.log("BUILD FAIL"); process.exit(); }
const tests = r.suites.flatMap((s) => s.specs).flatMap((sp) => sp.tests.map((t) => ({ title: sp.title, res: t.results.at(-1) })));
console.log(`passed ${tests.filter((t) => t.res?.status === "passed").length}/${tests.length}`);
for (const t of tests) if (t.res?.status !== "passed") console.log(" -", t.title, ":", (t.res?.error?.message ?? t.res?.status ?? "").replace(/\x1b\[[0-9;]*m/g, "").slice(0, 700));
