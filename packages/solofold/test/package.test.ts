import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

// Tests run compiled, from dist/test/.
const read = (file: string) => readFile(new URL(`../../${file}`, import.meta.url), "utf8");
const manifest = JSON.parse(await read("package.json"));

test("PKG-2: every dependency has an exact version", () => {
  for (const [name, version] of Object.entries<string>({ ...manifest.dependencies, ...manifest.devDependencies })) {
    assert.match(version, /^\d+\.\d+\.\d+$/, name);
  }
});

test("PKG-4: engines covers the floor of each supported Node line", () => {
  assert.deepEqual(manifest.engines, { node: "^22.12.0 || ^24.11.0 || >=26.13.0" });
});

// shortcut: only the 0.x rule (every minor is breaking), update when 1.0 defines what a breaking version is.
const isBreaking = (version: string) => /^0\.[1-9]\d*\.0$/.test(version);
const hasHeading = (changelog: string, version: string) => changelog.split("\n").includes(`## ${version}`);

test("PKG-6: a breaking minor needs its CHANGELOG.md heading", async () => {
  assert.ok(!isBreaking(manifest.version) || hasHeading(await read("CHANGELOG.md"), manifest.version), `CHANGELOG.md has no "## ${manifest.version}" heading`);
});

test("PKG-6: the gate treats 0.x minors as breaking and matches the heading exactly", () => {
  assert.deepEqual(["0.0.0", "0.0.3", "0.1.0", "0.4.0", "0.4.1", "0.10.0"].map(isBreaking), [false, false, true, true, false, true]);
  assert.ok(hasHeading("# Changelog\n\n## 0.4.0\n\n- note\n", "0.4.0"));
  assert.ok(!hasHeading("## 0.4.0\n", "0.4.1"));
  assert.ok(!hasHeading("## 0.40.0\n", "0.4.0"));
});
