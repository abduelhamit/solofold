# PROTOTYPE: Authoring format runtime comparison (throwaway)

Answers [Authoring format](https://github.com/abduelhamit/solofold/issues/8): which runtime
(Preact, Solid 2.0, VanJS, vanilla-TS control) an Author agent writes most reliably, at what
token cost and raw Page size. Never merged; lives on `prototype/authoring-format`.

- `arms/<arm>/`: the project template an Author run starts from (AGENTS.md + local reference).
- `tasks/<page>.md`: the prompt each Author gets, identical across arms.
- `grader/<page>.spec.ts`: hidden Playwright checks, run once after the Author's session.
- `run.mjs`: runs every (model, arm, page, trial), grades, writes `results/runs.jsonl`.
- `report.mjs`: pass@1 with Wilson 95% CI, tokens, cost, Page size per arm.

Run: `pnpm install && pnpm run setup && node run.mjs && node report.mjs`.

## Results

- `results/report.md`: runtime comparison (120 runs, build feedback verified in every session). Winner by the
  fixed rule: VanJS. `runs-no-build-feedback.jsonl` is an earlier batch where most Authors never built (harness bug).
- `results/jsx-report.md`: VanJS tag functions vs TSX through `arms/van-jsx/jsx/jsx-runtime.ts` (60 runs). Adopted: TSX.
- `*-artifacts.tar.gz`: every run's `src/`, Author transcript and build log.
