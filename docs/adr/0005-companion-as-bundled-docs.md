# Companion: bundled docs and an `AGENTS.md` index

The Companion has no running process. It is Markdown docs shipped inside the `solofold` package (`node_modules/solofold/docs/`), plus a block between markers in the project's `AGENTS.md`. The block holds one directive to read before using an API, the commands, the done criterion (`solofold check` prints OK and each warning is fixed or intended), the known traps, and an index of full doc paths with keywords. A one-line `CLAUDE.md` containing `@AGENTS.md` makes Claude Code load it. Scaffolding writes the block and `solofold build` refreshes it. Diagnostics link to a doc anchor: `see:` beside a concrete fix, and `read:` when the doc is the fix. We chose this because discovery is where agents fail: in Vercel's Next.js eval, the same docs scored 100% behind an `AGENTS.md` index and 53% as a skill that agents often never invoked. Next.js has since shipped the indexed setup and retired its knowledge skills and MCP knowledge tools. It also works in any agent that reads `AGENTS.md`, and the docs always match the installed version, even offline.

## Considered Options

- **A skill (`SKILL.md`):** loads precisely, but the agent has to decide to invoke it, and that is the step that failed in the eval.
- **An MCP server:** needs a running process and per-agent setup, and every result costs its full size. Next.js dropped its MCP knowledge tools.
- **A `solofold docs <query>` CLI:** answers precisely, but agents only find it if something points to it, and then the same index pointing at files works without new code.
- **Claude Code hooks for the traps:** fire at the right moment, but they exist only in Claude Code. Traps are pushed through diagnostics and fixed in the JSX adapter where possible.

Any of these can come back as an eval Arm if the eval shows the Author missing docs it needed.

## Consequences

- The block is capped at 4 KB, because it loads on every turn.
- Doc headings must resolve within a version, because diagnostics link to them, but they may change between versions: the docs, the block and every pointer come from the same installed package ([ADR 0008](0008-one-package-with-exact-pinned-internals.md)).
- The block's opening marker records the version that wrote it (`<!-- solofold 0.4.2 -->`). It is committed with the Project, so when `solofold build` rewrites a block written by another version, it can print one upgrade notice that points to the `CHANGELOG.md` entry of the first breaking version crossed.
- Every code example in the docs is compiled and type-checked in CI, because two wrong reference examples each caused a failed Page in the Authoring format prototype.
