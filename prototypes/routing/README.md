# PROTOTYPE: Routing authoring (throwaway)

Do Authors produce working in-page routing for a multi-view Page opened from `file://`, with no guidance,
a documented hash pattern, or a shipped `route` helper? Harness copied from `prototype/authoring-format`
(`run.mjs`, `report.mjs`, `grade.sh`, fixture; base arm `van-jsx`). Write-up: `docs/research/routing-authoring.md`.

- `arms/none`: `van-jsx` unchanged. `arms/pattern`: + "Routing" section in `docs/reference.md` + one AGENTS.md trap line.
  `arms/helper`: + `lib/route.ts` (`solofold/route`), same-size "Routing" section, same trap line.
- `tasks/recipes.md`: the prompt, identical across arms. `grader/recipes.spec.ts`: hidden checks (Chromium, `file://`).
- `grader/solutions/`: `hash` and `query-pushstate` must pass, `path-pushstate` and `no-routing` must fail.

Run: `pnpm install && pnpm run setup && WORK_DIR=/some/dir/outside/repo node run.mjs && node report.mjs`.

Validate the grader: for each `s` in `grader/solutions/`, copy `arms/none` to a scratch dir, put `$s/App.tsx` in
its `src/`, and run `./grade.sh <dir> recipes`.
