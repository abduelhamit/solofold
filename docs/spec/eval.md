# Eval

## Purpose

The eval measures Solofold as a product. One harness runs every **Arm** on a fixed suite of **Tasks**. Ablations decide whether a feature earns its place, and headline runs compare Solofold with external baselines at milestones.

## Interface

- **Home:** `eval/` in this repo. It runs on demand, not in CI.
- **Harness:** one runner and one report script, starting from `run.mjs` and `report.mjs` on [`prototype/authoring-format`](https://github.com/abduelhamit/solofold/tree/prototype/authoring-format/prototypes/authoring-format).
- **Arm:** a config the same harness runs. Baselines are Arms too.
- **Task:** a prompt, a hidden Playwright grader, and for an edit Task, its starting Page.
- **Committed:** the per-Trial summaries (JSONL) and the report.
- **Not committed:** transcripts and Page sources, except where an ADR cites them.

## Behavior

### Trials

- A **Trial** is one headless Claude Code session in a fresh, isolated workspace. It gets the Task prompt and the Arm's toolchain and nothing else: the graders and other Arms are out of its reach.
- It runs with no human and no grader feedback, and is graded once at its end.
- **Pre-scaffolding:** the harness prepares each workspace before the session starts, outside the measured cost and time:
  - Solofold Arms: `pnpm create solofold@<version> .`
  - React + Vite: the standard starter
  - Raw HTML: an empty folder
  - Edit Tasks: their existing Page
- **Caps:** 20 minutes of wall clock and 100 turns. Hitting either cap is a failure.
- **Models:** Sonnet 5.5 and Haiku 5.5 in every run, plus Opus 5.5 in headline runs.
- **Agent:** Claude Code only ([Not in v0](README.md#second-agent-harness-for-the-eval)).
- **Version pin:** each run pins one exact `solofold` version for all Solofold Arms.
- **Provenance,** recorded per Trial:
  - the model IDs
  - the Claude Code version
  - the Solofold commit and the exact `solofold` version
  - the Chromium version
  - the Arm config
  - the `init` output
- **Codes:** each Trial records the codes of every diagnostic that fired, parsed from `.solofold/<command>/report.md` ([diagnostics.md](diagnostics.md)).

### Condition evidence and invalid Trials

- Each Trial records proof that its Arm's condition held. The evidence per Arm is listed under [Arms](#arms).
- A Trial is **invalid** when:
  - its condition didn't hold,
  - an infrastructure or API error hit it, or
  - check crashed with exit 2 ([check.md](check.md)).
- An invalid Trial is rerun once and reported separately. It is never counted as a failure and never silently dropped.

### Task suite

The full suite has 18 greenfield Tasks and 3 edit Tasks.

- **12 greenfield Tasks** across these categories:
  - CRUD with persistence
  - Form or wizard with validation
  - Table or dashboard over embedded JSON, with a chart
  - Original small game or canvas
  - Multi-view Page with in-page routing
  - `static` document or explainer
  - Tool that uses an npm package
  - Page with images and fonts

  They include the three Tasks from the authoring-format measurement: a todo list with `localStorage`, a sortable and filterable table, and a three-step form.
- **3 design-system Tasks,** added at M4. An example is a settings dialog with a toggle and a validated field.
- **3 Library-reuse Tasks,** added at M6.
- **3 edit Tasks:** each starts from an existing Solofold Page and asks for a feature or a bug fix.
- **Prompts** state only the user-visible contract the grader relies on: labels, button text and the rough flow. They never mention implementation or a framework, so the same prompt is valid in every Arm.
- **Held-out set:** a third of the Tasks: 4 of the 12 greenfield Tasks, 1 design-system Task, 1 Library-reuse Task and 1 edit Task.
  - It is never read while tuning the Companion or diagnostics.
  - It runs only for ADR-level decisions and headline numbers.
- **Dev set:** every other Task. That is 8 + 2 + 2 greenfield Tasks and 2 edit Tasks.

### Grading

- **Pass or fail** comes only from hidden Playwright tests that query roles, labels and text.
- They run against the Arm's shipped single file (`dist/page.html` for Solofold Arms) in Chromium at one desktop viewport, 1280×720.
- **Task-specific graders:**
  - The in-page routing Task's grader opens a deep link and uses Back, on `file://`.
  - The CRUD with persistence Task's grader reloads the Page and expects the data back, on `file://`.
  - Design-system Tasks are graded with role and label queries.
- **No LLM or screenshot judge in v0.** Judges agree with humans only about 70–91% of the time, which adds noise to differences that are already small.
- **Grader validation:** before a Task enters the suite, its grader must pass at least 3 deliberately varied correct solutions and fail at least 2 seeded-bug mutants.

### Arms

Each ablation runs on the dev set and compares Arms that share one toolchain and differ only in the named feature. Every Trial records the build and check calls that ran. Some Arms record more evidence, as listed.

| Ablation | Arms | Decision rule | Extra condition evidence | Milestone |
|---|---|---|---|---|
| Check | Full check; no check (the command doesn't exist, the `AGENTS.md` block lists only `build`, and the check docs are left out) | default | none | M2 |
| Check | Check without auto-smoke | default | none | M3 |
| Check | Check with axe `serious` as a warning | default | none | M2 |
| Companion | Full Companion; no Companion (no block, no docs, no `see:` or `read:` lines); a flat `reference.md` the Author is told to read before coding | default | the files under the docs path the Author read; for no Companion, that the docs are absent | M2 |
| Diagnostics | Raw diagnostics: each tool's native output passed through, with no reshaping, `fix:` lines or dedupe. Pointers stay, so it doesn't overlap no Companion. | default | none | M2 |
| Diagnostics | No trap detectors: stock `vanjs-core` types, a `Child` type that accepts `null`, and no `van/static-read` | default | none | M3 |
| Design system | With the design system; without it (no `solofold/ui` and no design-system docs; the reset and tokens stay in both) | non-inferiority | none | M4 |
| Library | With a seeded Library and its index; without a Library | default | the `solofold add` calls, and the index and entry files the Author read | M6 |

### Baselines

Headline runs only:

- **Raw HTML:** the Author writes one `index.html` by hand, with no build step.
- **React + TypeScript + Vite + `vite-plugin-singlefile`.**

Every Arm gets the same shell, Node, pnpm, and Playwright with Chromium, which the prompt mentions. Baselines get no docs. Only Solofold Arms get the Solofold toolchain and the Companion.

### Metrics

In goal order:

1. **pass@1** with a Wilson CI. This is the primary metric.
2. **Cost per successful Trial** as the efficiency figure, plus tokens (input, output and cache) and wall time.
3. **Iterations:** build or check calls per Trial.
4. **Page size:** raw as the headline figure, plus gzip and brotli.
5. **Axe violation count:** recorded, never a gate.

### Sample sizes

- **Ablation:** the dev set × 2 models × 5 Trials per Arm. That is 100 Trials per Arm with the M2 suite and 140 with the full suite.
- **Headline:** the held-out set × 3 models × 10 Trials per Arm. That is 150 Trials per Arm with the M2 suite and 210 with the full suite.
- **Comparison:** a CI for the pass@1 difference between Arms, from a bootstrap that resamples whole Tasks, because Trials of the same Task are correlated.

### Decision rules

- Every rule is fixed before the runs. An experiment may set a stricter rule in advance, never after it has seen results.
- **Default rule:** a feature earns its place if either:
  - the CI of the pass@1 difference excludes 0 in its favor, or
  - the CI's lower bound is above −5 pp, and cost per success or raw size improves by at least 10%.

  Otherwise the feature is dropped.
- **Non-inferiority rule** (design system only): it passes if the lower bound of the pass@1 difference CI is above −5 pp. Size, cost per success and axe violation count are reported but don't decide.
  - Why: the design system was settled at charting, and v0 doesn't measure visual quality, its main benefit.
  - If it fails, the design system's API or docs are reworked. The design system isn't dropped.

## Diagnostics

None. The eval emits no codes. It reads the codes that Solofold commands print.

## Acceptance criteria

- **EVAL-1 (M2)** Every Arm, both baselines included, is a config that the same harness runs.
- **EVAL-2 (M2)** Each Trial runs headless in a fresh workspace from which the graders, other Arms and other Trials can't be read, with no human input and no grader feedback.
- **EVAL-3 (M2)** Each workspace is pre-scaffolded as its Arm requires before the session starts, and neither the scaffold's cost nor its time is counted in the Trial's metrics.
- **EVAL-4 (M2)** A Trial that reaches 20 minutes or 100 turns is stopped and graded as a failure.
- **EVAL-5 (M2)** Each Trial's summary holds the model IDs, the Claude Code version, the Solofold commit, the exact `solofold` version, the Chromium version, the Arm config, the `init` output, the condition evidence and the codes that fired. All Solofold Arms in one run share one `solofold` version.
- **EVAL-6 (M2)** A Trial without its Arm's condition evidence, hit by an infrastructure or API error, or whose check exited 2 is marked invalid, rerun once, and reported apart from the pass@1 figures.
- **EVAL-7 (M2)** The suite holds 12 greenfield Tasks covering all eight categories, including the three authoring-format Tasks, and 3 edit Tasks. 4 greenfield Tasks and 1 edit Task are held out.
- **EVAL-8 (M2)** No prompt names a framework or an implementation detail, and each Task uses the same prompt in every Arm.
- **EVAL-9 (M2)** Every Task's grader passes at least 3 varied correct solutions and fails at least 2 seeded-bug mutants.
- **EVAL-10 (M2)** The routing Task's grader opens a deep link and uses Back, and the CRUD Task's grader reloads and expects its data back, both on `file://`.
- **EVAL-11 (M2)** Ablation runs use only the dev set. The held-out set runs only in headline runs.
- **EVAL-12 (M2)** The report gives, per Arm and model: pass@1 with a Wilson CI, cost per successful Trial, tokens, wall time, iterations, raw, gzip and brotli Page size, and the axe violation count.
- **EVAL-13 (M2)** Comparing two Arms gives a bootstrap CI of the pass@1 difference that resamples whole Tasks, and the verdict of the rule fixed for that experiment.
- **EVAL-14 (M2)** Headline runs include the raw HTML and React + Vite baselines, with the same shell, Node, pnpm and Playwright with Chromium as the Solofold Arms, and no docs.
- **EVAL-15 (M2)** The per-Trial JSONL and the report are committed. Transcripts and Page sources are ignored by git.
- **EVAL-16 (M2)** The no check, axe `serious` as a warning, no Companion, flat `reference.md` and raw diagnostics Arms run.
- **EVAL-17 (M3)** The check without auto-smoke and no trap detectors Arms run.
- **EVAL-18 (M4)** The suite holds 3 design-system Tasks, 1 of them held out, and the design-system Arms run under the non-inferiority rule.
- **EVAL-19 (M6)** The suite holds 3 Library-reuse Tasks, 1 of them held out, and the Library Arms run.

## Known limits

- Only one agent, Claude Code, runs the Trials.
- Grading uses only role, label and text queries at one desktop viewport. Visual, design and responsive quality aren't measured ([Not in v0](README.md#visual-design-and-responsive-quality-in-the-eval)).
- Five Trials per Task and model in ablations give wide CIs, so small differences rarely decide.
- Svelte and Alpine aren't baselines: Svelte 5 adds breaking-release noise, and Alpine is close to raw HTML.

## Decided in

- [Eval design: task suite, baselines, metrics](https://github.com/abduelhamit/solofold/issues/13)
- [Library: storage, discovery and copy-in](https://github.com/abduelhamit/solofold/issues/9): the Library Arms
- [Companion: what it answers and how it is delivered](https://github.com/abduelhamit/solofold/issues/14): the Companion Arms
- [Check: what it runs and reports](https://github.com/abduelhamit/solofold/issues/15): the check Arms
- [Design system: tokens and base components](https://github.com/abduelhamit/solofold/issues/16): the design-system Arms, Tasks and non-inferiority rule
- [Diagnostic conventions: shape, wording and doc pointers of build and check output](https://github.com/abduelhamit/solofold/issues/18): the diagnostics Arms and recorded codes
- [Project scaffolding: what a fresh project contains and how the Author starts one](https://github.com/abduelhamit/solofold/issues/19): pre-scaffolded workspaces
- [In-page routing and state persistence](https://github.com/abduelhamit/solofold/issues/20): the routing and persistence graders
- [Toolchain versioning and upgrades](https://github.com/abduelhamit/solofold/issues/21): one exact version per run
- [Write spec: check and eval](https://github.com/abduelhamit/solofold/issues/28): the turn cap, and the number and split of design-system and Library-reuse Tasks
