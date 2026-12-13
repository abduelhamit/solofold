# How agents consume framework knowledge most token-efficiently

Research for [#5](https://github.com/abduelhamit/solofold/issues/5). Gathered 2026-12-13 against primary sources. Vocabulary follows [`GLOSSARY.md`](../../GLOSSARY.md). This file surfaces facts; the Companion design is decided in a later grilling ticket.

## Question

What mechanisms exist for giving a coding agent knowledge of an unfamiliar framework, and what does the evidence say about their token efficiency and accuracy? Which let the agent pull exactly what it needs, and how do current agents discover and use each?

## Short answer

- **Passive pointer beats on-demand discovery in the only head-to-head eval.** Vercel's Next.js 16 evals: a compressed 8 KB docs *index* in `AGENTS.md`, pointing at local Markdown files, scored 100%. The same docs as a skill scored 53% (= no docs) because the agent skipped the skill in 56% of cases. Explicit "use the skill" wording raised it to 79%. [V1]
- **The index is passive, the content is pulled.** The winning setup did not put docs in context. It put a map plus one directive ("prefer retrieval-led reasoning") in context and let the agent `read` files. Next.js now ships this as a product: docs bundled in `node_modules/next/dist/docs/`, a managed `AGENTS.md` block written by `next dev`, and its first-party *knowledge* skills and MCP knowledge tools retired in favor of it. [N2, N3]
- **Long always-on context is not free and often does not help.** Gloaguen et al. (ETH, SWE-bench Lite + AGENTbench): repository context files do not generally improve success and raise inference cost by over 20%. Repo overviews in particular do not help; instructions are followed, and naming a tool makes agents use it. [P1]
- **Skills help when curated and focused, and when they are actually loaded.** SkillsBench: curated skills +16.6 pp on average; focused skills with at most three modules beat exhaustive bundles; self-generated skills do not help. [P3] The weak point is the trigger decision, not the content. [V1]
- **Deferred tool loading makes MCP cheap to install, not cheap to use.** Claude Code defers MCP tool schemas by default (only names and server instructions at start). Anthropic reports 85% fewer tokens and better tool-selection accuracy with tool search. [C4, A2] Every MCP result still costs its full size (default cap 25,000 tokens). [C4]
- **Push channels exist and are precise.** Claude Code hooks can inject up to 10,000 characters at session start, alongside a prompt, or next to a specific tool result filtered by tool and path (`Edit(*.ts)`). [C3] Path-scoped rules and `paths` on skills load only when matching files are touched. [C2, C1]
- **llms.txt is a format for curated indexes, not a discovery channel.** No agent auto-fetches it; log studies show crawlers rarely request it (secondary sources). It is useful when something else (an `AGENTS.md` line, a skill, a tool) points the agent to it. [L1, L2]
- **Portability is now high.** `AGENTS.md` and the Agent Skills format (`SKILL.md`) are read by Claude Code, Codex, Copilot, Cursor (now branded Grok Build in its docs), Gemini CLI and others. Hooks, path-scoped rules, monitors and LSP wiring are per-agent. [AG, S1, X1–X5]

## Mechanisms

### 1. Always-loaded instruction files (`AGENTS.md`, `CLAUDE.md`)

**How it works.** A Markdown file at the repo root (and above, and in nested directories) concatenated into the system context at session start.

- **Claude Code** loads `CLAUDE.md` / `CLAUDE.local.md` from the working directory and every parent at launch. Files in subdirectories load on demand when Claude reads, writes or edits a file there. Since v2.1.277 it reads `AGENTS.md` natively, but by default only when no `CLAUDE.md` exists on the path (setting `claude-md-and-agents-md` reads both). `@path` imports expand inline, up to four hops, and do *not* reduce context cost. Guidance: under 200 lines per file. HTML block comments are stripped before injection. On-demand files over a per-file limit (40,000 chars on a 200K window) are truncated with a note telling Claude to read the rest. [C2]
- **Path-scoped rules** (`.claude/rules/*.md` with `paths:` globs) load only when Claude reads or edits a matching file. [C2] Equivalents: Copilot `.github/instructions/*.instructions.md` with `applyTo` [X3]; Cursor/Grok Build `.cursor/rules/*.mdc` with `globs`, plus "Apply Intelligently" (description-triggered) and manual rules. [X2]
- **Codex** walks from the Git root down to the cwd, one file per directory (`AGENTS.override.md` > `AGENTS.md` > fallback names), concatenated root-first, combined cap `project_doc_max_bytes` = 32 KiB by default. [X1]
- **Copilot** (cloud agent, code review): nearest `AGENTS.md` wins; root `CLAUDE.md` or `GEMINI.md` also accepted. [X3]
- **AGENTS.md** is an open format stewarded by the Agentic AI Foundation (Linux Foundation); its site lists 20+ supporting agents and claims use by over 60k open-source projects. [AG]

**Push or pull.** Push. Cost is paid on every turn of every session, whether used or not.

**Evidence.**
- Vercel: an 8 KB pipe-delimited index of doc file paths plus `IMPORTANT: Prefer retrieval-led reasoning over pre-training-led reasoning` scored 100% across build/lint/test on Next.js 16 APIs absent from training data. Compressed from 40 KB to 8 KB with no loss. [V1]
- Next.js's ongoing public eval (last run 2026-12-12, pass@4): with the `AGENTS.md` pointer most models score equal or higher, for example Claude Sonnet 5 82% → 100%, GPT 6 Luna 86% → 96%, Cursor Composer 2.5 82% → 96%; top models are at 100% either way. [N4]
- Gloaguen et al.: context files (LLM-generated or developer-written) do not generally improve success and cost over 20% more; "repository overviews ... are not helpful"; useful for non-standard practices. v1 (2026-02) said they *reduce* success; v3 (2026-09) softened to "do not generally improve". [P1]
- Lulla et al.: curated `AGENTS.md` reduced runtime 28.6% and output tokens 16.6% on focused PRs (efficiency, not correctness). [P2, unverified beyond search summary]

**Read across the two.** Vercel/Next.js measured *knowledge the model lacks* (new APIs), with a terse pointer. Gloaguen measured *general repo context* on tasks the model could already solve. Both are consistent with: an always-loaded file pays off when it is a short map to facts the model does not have, and costs tokens without benefit when it restates what the model can infer.

### 2. Agent Skills (`SKILL.md`)

**How it works.** A directory with `SKILL.md` (YAML `name` ≤ 64 chars, `description` ≤ 1,024 chars) plus optional `references/`, `scripts/`, `assets/`. Progressive disclosure: metadata (~100 tokens per skill) at startup, body (< 5,000 tokens recommended, < 500 lines) on activation, resources only when read; scripts are executed, not loaded. [S1, A3]

- **Claude Code**: listing of names and descriptions in context every turn, budget 1% of the context window, each entry capped at 1,536 chars (`description` + `when_to_use`); least-used descriptions dropped first on overflow. Body enters once and stays; after compaction the first 5,000 tokens of each invoked skill are re-attached within a 25,000-token shared budget. Extensions: `paths` globs (skill surfaces only for matching files), nested `.claude/skills/` in subdirectories that load when Claude first touches a file there, `disable-model-invocation`, `context: fork` (runs in a subagent), and `` !`cmd` `` dynamic injection that runs a shell command and inlines its output before Claude sees the skill. Plugins and MCP servers can ship skills. [C1, C4]
- **Codex**: `.agents/skills` from cwd up to repo root plus `~/.agents/skills`; listing budget 2% of context (8,000 chars if unknown), up to 10,000 tokens configurable; implicit (description match) or explicit `$skill`. [X4]
- **Copilot**: cloud agent, CLI, code review, VS Code/Visual Studio/JetBrains agent mode; `.github/skills`, `.claude/skills`, `.agents/skills`. [X5]
- **Cursor / Grok Build**: `.cursor/skills`, `.agents/skills`, and compatibility paths `.claude/skills`, `.codex/skills`; supports `paths` (legacy `globs`) and `disable-model-invocation`. [X6]
- **Gemini CLI**: `.gemini/skills` or `.agents/skills`; model calls `activate_skill`; user confirms activation. [X7]

**Push or pull.** Metadata pushed, body and resources pulled by the agent's own decision.

**Evidence.**
- Vercel: skill never invoked in 56% of cases; default skill = baseline 53%; explicit instruction → 79% and 95%+ trigger rate. Wording mattered: "explore project first, then invoke skill" beat "You MUST invoke the skill", which anchored on docs and missed project context. Vercel's own caveat: the gap "may close as models get better at tool use"; skills suit user-triggered, action-specific workflows. [V1]
- Next.js 16.3 retired its knowledge skills ("With the bundled docs now reaching agents through the managed AGENTS.md block, we're retiring those Skills") and kept skills only for multi-step workflows (`next-dev-loop`, Cache Components adoption). [N3]
- SkillsBench (86–87 tasks, Claude Code / Codex CLI / Gemini CLI harnesses, paired runs): curated skills raise pass rate 33.9% → 50.5%; focused skills (≤ 3 modules) beat exhaustive ones; self-generated skills ≤ baseline. [P3]

### 3. llms.txt and Markdown-served docs

**How it works.** `/llms.txt`: H1, blockquote summary, H2 sections of `[name](url): notes` link lists. Pages may offer `.md` variants, discoverable via `rel="alternate" type="text/markdown"`. Proposed by Jeremy Howard, 2024-09-03 (v2.1). `llms-full.txt` is a common convention but not in the spec. [L1]

**Discovery.** None built in. The agent must be told (an `AGENTS.md` line, a skill, a tool) or decide to fetch it. Anthropic's own docs pages embed a "Documentation Index: fetch llms.txt" note at the top of every page for this reason (observed while fetching [C1]–[C4]). Next.js serves `.md` for every docs URL and on `Accept: text/markdown`, plus `/docs/llms.txt` and `/docs/llms-full.txt`. [N3]

**Push or pull.** Pull, over the network.

**Evidence.** No accuracy evals found. Log studies (secondary: Ahrefs via write-ups, Arrivl) report that crawlers almost never request `/llms.txt`, and no major LLM vendor has said its production systems read it. [L2, unverified primary] Relevance to Solofold is low as a channel but the *index format* is the same shape Vercel's winning `AGENTS.md` index used.

### 4. Version-matched docs bundled in the package, plus a pointer

**How it works.** The framework's npm package ships its docs as plain Markdown; an always-loaded file points at them. Next.js 16.2+: full docs in `node_modules/next/dist/docs/` (mirrors the site, includes `index.md` and `llms.txt`); 16.3+: `next dev` writes a marker-delimited block into `AGENTS.md` (and a `CLAUDE.md` with `@AGENTS.md`) when it detects an AI agent, preserving content outside the markers; opt-out via `agentRules: false`. [N1, N2, N3]

**Push or pull.** Pointer pushed (a few lines), docs pulled with the agent's ordinary file tools. Works offline, always matches the installed version, needs no agent-specific integration.

**Evidence.** This is the configuration behind [V1] and [N4]. Next.js chose it over skills and over MCP knowledge tools in production. [N3]

### 5. MCP servers

**How it works.** A process exposing tools (model-invoked), resources (application-driven; Claude Code exposes them via `@` mentions and list/read tools), prompts, and an `instructions` string. [M1, C4]

- **Claude Code**: tool search on by default; only tool names and server instructions load at start; schemas are fetched via a `ToolSearch` call. Server instructions are cut at 4,096 chars; deferred tool descriptions at 16,384. Output: warning at 10,000 tokens, default cap 25,000 (`MAX_MCP_OUTPUT_TOKENS`); text results over 50,000 chars saved to a file. MCP servers can also ship skills (public beta, v2.1.331+). [C4]
- Anthropic's Tool Search Tool: ~77K → ~8.7K tokens of tool definitions ("85% reduction"; the numbers compute to ~89%), MCP eval accuracy Opus 4 49% → 74%, Opus 4.5 79.5% → 88.1%. [A2]
- Anthropic's "code execution with MCP": present tools as files the agent reads on demand; illustrative example 150,000 → 2,000 tokens (98.7%), method not detailed. [A1]

**Push or pull.** Pull (tool calls). Instructions pushed.

**Evidence.** No eval found comparing an MCP docs server with file-based docs for framework knowledge. Next.js removed the knowledge-base tools from its DevTools MCP server in 16.3 because bundled docs "now serv[e] that purpose", keeping MCP for runtime state (compilation issues, routes, logs). [N3] Context7 now leads with a CLI + skill install ("No MCP is required") and keeps MCP as an alternative. [K1]

### 6. CLI docs commands

**How it works.** A command the agent runs through its shell, for example `ctx7 docs <libraryId> <query>` [K1], or a framework's own `<tool> docs <topic>`. Output lands in context like any Bash result. Claude Code plugins can put executables on the Bash tool's `PATH` via `bin/`. [C5]

**Discovery.** The agent must learn the command exists: from `AGENTS.md`, a skill, or `--help`. No agent auto-discovers CLIs.

**Push or pull.** Pull. Costs only what the command prints, so the tool controls granularity (one symbol, one page, one example). Works in every agent that has a shell; no protocol support needed.

**Evidence.** No eval found for CLI docs vs. other channels. Indirect: Context7's shift to CLI + skill as its default mode. [K1]

### 7. LSP and type information

**How it works.** Claude Code plugins can declare language servers (`.lsp.json`). With one running, Claude gets diagnostics pushed after every edit (default `diagnostics: true`) and a read-only `LSP` tool for symbol navigation instead of text search. An official `typescript-lsp` plugin exists; it needs `typescript-language-server` installed and does not run in cloud sessions. [C5, C6]

**Push or pull.** Diagnostics pushed (only on errors the edit introduced); navigation pulled.

**Relevance.** Types act as documentation the agent already knows how to read: a `.d.ts` with TSDoc carries signatures and short docs at the exact symbol, and a type error after an edit tells the agent precisely what it got wrong. Solofold already settled on strict TypeScript checked at build (map #1), so the type checker is available to every agent through the check command even without LSP wiring. No eval found measuring LSP or `.d.ts` as a documentation channel.

### 8. Proactive background processes (hooks, monitors)

**How it works (Claude Code).** Command hooks return `additionalContext` (or plain stdout on some events), which Claude Code wraps in a system reminder. [C3]

| Event | Where context lands |
| :- | :- |
| `SessionStart`, `SubagentStart` | Before the first prompt |
| `UserPromptSubmit` | Alongside the user's prompt |
| `PreToolUse`, `PostToolUse`, `PostToolUseFailure` | Next to the tool result |
| `Stop` | End of turn; conversation continues |
| `PreCompact` | Instructions for the compaction summary |

Each string is capped at 10,000 characters; beyond that Claude gets a file path and a 2,000-char preview and is not told to read it. Filters: `matcher` by tool name; `if` with permission-rule syntax such as `"Edit(*.ts)"` matches tool *and* path (best-effort for Bash). Anthropic recommends phrasing injected text as plain facts to avoid prompt-injection defenses. Plugins can also run `monitors`: persistent background commands that start at session start or on first invocation of a skill and notify the session. [C3, C5]

**Other agents.** Not researched in depth; hooks are agent-specific (Codex, Copilot and Cursor each have their own or none). Unverified.

**Push or pull.** Push, deterministic, scoped to an event. The only channel that can attach knowledge to the exact moment an agent edits a given file type or hits a given error, without the agent deciding to look.

**Evidence.** No published eval of hook-injected docs found. Claude Code's own docs recommend moving must-hold rules from skills into hooks because skills get skipped. [C1]

### 9. Hosted docs retrieval services (Context7)

**How it works.** A service indexes many libraries' docs; the agent calls `resolve-library-id` then `query-docs` (MCP) or `ctx7 library` / `ctx7 docs` (CLI). The README recommends an always-on rule ("Always use Context7 when I need library/API documentation ...") because otherwise the agent does not call it. No token or accuracy numbers published; the README disclaims accuracy of community-contributed docs. [K1]

**Relevance.** Pattern evidence only: even a dedicated retrieval tool needs a pushed trigger line to be used reliably, matching [V1].

## Comparison

| Mechanism | How the agent discovers it | Push / pull | Token cost profile | Accuracy evidence | Agent support |
| :- | :- | :- | :- | :- | :- |
| Root `AGENTS.md` / `CLAUDE.md` | Auto-loaded at session start | Push | Full size on every turn; guidance < 200 lines (Claude), 32 KiB cap (Codex) | Index + directive: 53% → 100% [V1]; Next.js live evals mostly ≥ [N4]; generic overviews: no gain, +20% cost [P1] | Near-universal [AG] |
| Nested / path-scoped rules | Auto-loaded when a matching file is read or edited | Push (lazy) | Zero until triggered, then full size | None found | Claude Code, Copilot, Cursor; semantics differ [C2, X2, X3] |
| Agent Skills | Name + description listed; agent decides | Metadata push, body pull | ~100 tokens/skill/turn listed; body < 5k tokens once; resources on read | Uninvoked 56%, = baseline; 79% with explicit instruction [V1]; curated focused +16.6 pp [P3] | Claude Code, Codex, Copilot, Cursor, Gemini CLI [S1, X4–X7] |
| Skill with `paths` | Listed only when matching files are touched | Push (lazy) + pull | Like skills, but listing cost only in relevant sessions | None found | Claude Code, Cursor [C1, X6] |
| Bundled docs + pointer | Pointer in `AGENTS.md`; agent reads files | Pointer push, content pull | A few lines per turn + only files read | Production choice of Next.js; behind [V1], [N4] | Any agent with file tools |
| llms.txt / `.md` docs | Only if told | Pull (network) | Index + pages fetched | None found; crawlers rarely fetch it [L2] | Any agent with web fetch |
| MCP docs server | Server instructions + deferred tool names | Pull | Instructions ≤ 4,096 chars/turn; results ≤ 25k tokens each | Tool search accuracy gains [A2]; no docs-vs-files eval; Next.js retired its knowledge tools [N3] | Most agents; deferral is Claude-specific [C4] |
| CLI docs command | Only if told (`AGENTS.md`, skill, `--help`) | Pull | Exactly what the command prints | None found | Any agent with a shell |
| LSP / types | Diagnostics auto-pushed after edits; LSP tool | Push (on error) + pull | Diagnostics only when errors occur | None found for docs use | Claude Code plugin (not cloud) [C6]; type checker via check command is universal |
| Hooks | Configured; fire on events | Push (event-scoped) | ≤ 10,000 chars per injection, only when the event matches | None found | Claude Code [C3]; others vary (unverified) |
| Hosted retrieval (Context7) | Needs a rule to trigger | Pull | Per query | No published numbers [K1] | MCP or CLI, multi-agent |

## Facts that bear on the Companion design (no decision implied)

- The failure mode with the strongest evidence is **the agent not knowing it should look**, not the cost of looking. Every channel that relies on the agent's own judgment (skills, MCP, CLI, llms.txt, Context7) showed or needed a pushed trigger. [V1, K1, N2]
- The cheapest pushed trigger that worked is **a compressed index plus one directive**, about 8 KB for all of Next.js. [V1] At ~4 chars/token that is roughly 2k tokens per turn (estimate, not measured).
- Content placed in files the agent reads with ordinary tools is portable across every agent with a shell; skills are nearly as portable; hooks, path-scoped rules, monitors and LSP are agent-specific.
- Lazy pushed channels (nested `CLAUDE.md`/`AGENTS.md`, path-scoped rules, skills with `paths`, `PreToolUse`/`PostToolUse` hooks with `if: "Edit(*.ext)"`) can tie Library or component knowledge to the files the Author is editing, at zero cost otherwise. Whether nested files or skills inside `node_modules/` are picked up by Claude Code or other agents was not verified.
- Workflows (multi-step, verify-in-browser) are where skills still earn their place after Next.js retired knowledge skills. [N3]
- Agent-oriented diagnostics are a knowledge channel too: Next.js 16.3 errors carry labeled fixes and links to per-error pages "written for agents to read". [N3] This overlaps with map #1's agent-facing check command.

## Unverified or open

- Lulla et al. [P2] and the Khatri ablation study (arXiv 2607.27250) were seen only through search summaries.
- llms.txt usage statistics come from secondary write-ups; the Ahrefs primary post was not read. [L2]
- Vercel did not state which models or how many eval cases [V1] used.
- Hook mechanisms in Codex, Copilot, Cursor/Grok Build and Gemini CLI were not researched.
- Whether Claude Code, Codex or others discover `AGENTS.md`, `CLAUDE.md` or `.claude/skills/` inside `node_modules/` (gitignored) is untested.
- Cursor's docs now redirect to `docs.grok.com` and call the product "Grok Build"; the ownership change was seen only in search results.
- The 2k-token estimate for an 8 KB index is a rule-of-thumb conversion.

## Sources

- [C1] Claude Code, "Extend Claude with skills": https://code.claude.com/docs/en/skills
- [C2] Claude Code, "How Claude remembers your project" (CLAUDE.md, AGENTS.md, rules): https://code.claude.com/docs/en/memory
- [C3] Claude Code, "Hooks reference": https://code.claude.com/docs/en/hooks
- [C4] Claude Code, "Connect Claude Code to tools via MCP": https://code.claude.com/docs/en/mcp
- [C5] Claude Code, "Plugin manifest reference": https://code.claude.com/docs/en/plugins-reference
- [C6] Claude Code, "Code intelligence plugins": https://code.claude.com/docs/en/plugins/code-intelligence
- [A1] Anthropic Engineering, "Code execution with MCP" (2025-11-04): https://www.anthropic.com/engineering/code-execution-with-mcp
- [A2] Anthropic Engineering, "Introducing advanced tool use" (2025-11-24): https://www.anthropic.com/engineering/advanced-tool-use
- [A3] Anthropic Engineering, "Equipping agents for the real world with Agent Skills" (2025-10-16): https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills
- [S1] Agent Skills specification: https://agentskills.io/specification
- [AG] AGENTS.md: https://agents.md/
- [L1] llms.txt proposal: https://llmstxt.org/
- [L2] Secondary, llms.txt usage: https://arrivl.ai/blog/does-anything-fetch-your-llms-txt, https://llmtxt.info/blog/agents-do-not-look-for-llms-txt/
- [M1] MCP specification 2025-11-25, Resources: https://modelcontextprotocol.io/specification/2025-11-25/server/resources
- [V1] Vercel, "AGENTS.md outperforms skills in our agent evals" (2026-01-27): https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals
- [N1] Next.js, "How Next.js supports AI coding agents": https://nextjs.org/docs/app/guides/ai-agents
- [N2] Next.js 16.2 AI improvements (2026-03-18): https://nextjs.org/blog/next-16-2-ai
- [N3] Next.js 16.3 AI improvements (2026-06-26): https://nextjs.org/blog/next-16-3-ai-improvements
- [N4] Next.js AGENTS.md evals (run 2026-12-12): https://nextjs.org/evals/agents-md
- [P1] Gloaguen et al., "Evaluating AGENTS.md" (arXiv 2602.11988, v3 2026-09-29): https://arxiv.org/abs/2602.11988
- [P2] Lulla et al., "On the impact of AGENTS.md files on the efficiency of AI coding agents" (arXiv 2601.20404): https://arxiv.org/abs/2601.20404
- [P3] Li et al., "SkillsBench" (arXiv 2602.12670, v4 2026-06-14): https://arxiv.org/abs/2602.12670
- [K1] Context7 README: https://github.com/upstash/context7
- [X1] Codex, AGENTS.md discovery: https://learn.chatgpt.com/docs/agent-configuration/agents-md
- [X2] Cursor / Grok Build, Rules: https://docs.grok.com/build/agents-window/rules (redirected from cursor.com/docs/context/rules)
- [X3] GitHub Copilot, repository custom instructions: https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions
- [X4] Codex, Build skills: https://learn.chatgpt.com/docs/build-skills
- [X5] GitHub Copilot, About agent skills: https://docs.github.com/en/copilot/concepts/agents/about-agent-skills
- [X6] Cursor / Grok Build, Skills: https://docs.grok.com/build/agents-window/skills.md (redirected from cursor.com/docs/skills.md)
- [X7] Gemini CLI, Agent Skills: https://geminicli.com/docs/cli/skills/
