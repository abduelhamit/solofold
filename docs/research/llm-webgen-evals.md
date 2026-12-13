# Prior art: evals for LLM web page generation

Research for [#7](https://github.com/abduelhamit/solofold/issues/7). Feeds the eval design ticket [#13](https://github.com/abduelhamit/solofold/issues/13). This file surfaces facts. It decides nothing.

Researched 2026-12-13 against papers (arXiv abstracts and HTML full text), first-party repos, and first-party blog posts. Items marked **(unverified)** come from secondary sources, or from a partial read of the primary source.

## Summary

- **Three grading families exist**, and the field is moving from the first to the third:
  1. **Visual similarity** to a reference screenshot (Design2Code, DesignBench). Cheap and deterministic, but needs a reference and ignores behavior.
  2. **Scripted interaction tests** (FrontendBench with Jest and Puppeteer, Web-Bench with Playwright, Next.js evals, Lawson's benchmark). Deterministic, but each task needs hand-written tests that do not depend on DOM structure.
  3. **Agent or MLLM judges** that click through the Page and grade it against a checklist (WebGen-Bench, ArtifactsBench, WebCompass, Cookie-Bench, WebUIProof). Flexible, but the WebDevJudge paper measured only about 70% agreement with humans for the best judge.
- **Single-file HTML is already a common output format**: Design2Code (HTML plus inline CSS), FrontendBench (one HTML page with embedded CSS and JS), and WebDev Arena (one React file with a default export). Tasks in that format are easy to sandbox and render.
- **Few benchmarks report token, cost, or time metrics.** The best public template is Vercel's Next.js agent evals: pass@1 with 95% Wilson CIs, plus mean tokens, cost, and time per trial across passing and failing runs. Every academic benchmark reviewed here reports quality only.
- **Framework-vs-framework comparisons exist, but they are small and noisy.** Web-Bench, DesignBench, WebCompass, SvelteBench, and Lawson's 12-stack benchmark all exist. React or vanilla tends to lead and Angular tends to trail, but the samples are tiny, with roughly one project or app per framework, and confidence intervals mostly overlap.
- **The harness changes the ranking.** JoyFrontBench found that model rankings change between OpenHands and OpenCode, and WebGen-Bench found the same between Bolt.diy, Aider, and OpenHands. A fair framework comparison must hold the harness fixed.

## Benchmarks

### Visual-fidelity (screenshot to code)

**Design2Code** (Si et al., NAACL 2025, [arXiv:2403.03163](https://arxiv.org/abs/2403.03163))
- **Tasks:** 484 real web pages from C4. Each page was turned into one HTML file with inline CSS. Scripts, SVG, iframes, and external links were removed, and images were replaced by a placeholder. Input is a screenshot only.
- **Metrics:** five automatic scores: Block-Match (text blocks matched with Jonker-Volgenant), Text (Dice similarity), Position, Color (CIEDE2000), and CLIP similarity after inpainting the text.
- **Human calibration:** A logistic regression on the metrics predicted pairwise human preference with 79.9% accuracy. The Text score had a negative coefficient, so humans weigh layout over exact text.
- **Result:** GPT-4o led every metric (for example, Block-Match 93.0).

**DesignBench** ([arXiv:2506.06251](https://arxiv.org/abs/2506.06251), [repo](https://github.com/WebPAI/DesignBench))
- **Tasks:** 900 tasks across React, Vue, Angular, and vanilla HTML/CSS, in three types: generation (430), edit (359), and repair (111).
- **Metrics:** CLIP and SSIM, compilation success rate, code-diff similarity, and GPT-4o as a 0–10 judge. The judge agreed with human validation 95.5% of the time on edit and 91.9% on repair.
- **Framework finding:** see [Framework-vs-framework comparisons](#framework-vs-framework-comparisons).

**Interaction2Code** (ASE 2025, [arXiv:2411.03292](https://arxiv.org/abs/2411.03292))
- **Tasks:** 127 pages with 374 interactions across 31 interaction categories.
- **Findings:** MLLMs generate interactions worse than static pages, and fail most on visually subtle interactions. The abstract does not name the metrics.

### Scripted interaction tests

**FrontendBench** (Zhu et al., [arXiv:2506.13832](https://arxiv.org/abs/2506.13832))
- **Tasks:** 148 prompt–test pairs at five difficulty levels. Output is a single HTML page with embedded CSS and JS, and no framework.
- **Grading:** Jest with Puppeteer in a Node sandbox. A task scores 1 only if all of its tests pass.
- **Calibration:** 90.5% average agreement with human judgment.
- **Results:** o3-mini 83.1%, DeepSeek-R1 75.0%. No repo was released at the time of the paper.

**Web-Bench** (ByteDance, [arXiv:2505.07473](https://arxiv.org/abs/2505.07473), [repo](https://github.com/bytedance/web-bench))
- **Tasks:** 50 projects of 20 sequentially dependent tasks each, with about 3.6 Playwright end-to-end tests per task. The projects cover web standards (DOM, CSS, SVG, Canvas, WebGL) and frameworks: React, Vue, Angular, Svelte, state libraries, CSS tools, bundlers, and full-stack frameworks.
- **Metrics:** Pass@1, and Pass@2, which is a retry with the error context.
- **Harness:** a minimal "Web-Agent" that builds the prompt, calls the model, and extracts the files. It is not a tool-using agent.
- **Result:** best Pass@1 was 25.1%, by Claude 3.7 Sonnet.

**SvelteBench** ([repo](https://github.com/khromov/svelte-bench))
- **Tasks:** nine Svelte 5 component tasks covering runes, snippets, and effects. Each task has a prompt, a Vitest test, and a reference component.
- **Metrics:** pass@1 and pass@10, computed HumanEval-style.
- **Context variant:** an optional `--context` flag injects `llms-small.txt`, so it can compare runs with and without docs.

**WebApp1K** ([arXiv:2408.00019](https://arxiv.org/abs/2408.00019))
- Web-app code generation judged by correctness tests.
- **Finding:** prompting techniques gave no consistent gain.
- **(unverified)** That it is React and Jest based: the abstract does not say.

### Agent or MLLM judges

**WebGen-Bench** (Lu et al., [arXiv:2505.03733](https://arxiv.org/abs/2505.03733), [repo](https://github.com/mnluzimu/WebGen-Bench))
- **Tasks:** 101 instructions with 647 test cases.
- **Functional grading:** A WebVoyager UI agent backed by Qwen2.5-VL-32B runs each test case in at most 15 interactions and returns YES, PARTIAL, or NO. Accuracy = (Yes + 0.5 × Partial) / Total. The agent agreed with human testers 86–94% of the time.
- **Appearance grading:** GPT-4o scores appearance from 1 to 5.
- **Harnesses compared:** Bolt.diy, Aider, and OpenHands. Best: Bolt.diy with DeepSeek-R1 at 27.8%.
- **Gap:** no token or cost metrics for the generation runs.

**ArtifactsBench** (Tencent Hunyuan, [arXiv:2507.04952](https://arxiv.org/abs/2507.04952), [project](https://artifactsbenchmark.github.io))
- **Tasks:** 1,825 tasks in nine categories: games, SVG, web apps, simulations, data science, and others.
- **Rendering:** Playwright headless Chromium at 1024×768, with three screenshots taken before, during, and after scripted interaction.
- **Grading:** Gemini-2.5-Pro, cross-checked by Qwen2.5-VL-72B, sees the code and the screenshots and scores a 10-dimension per-task checklist.
- **Calibration:** 94.4% ranking consistency with WebDev Arena, and up to 91% pairwise agreement with human experts.
- **(unverified)** That every artifact is a single HTML file: the paper says "self-contained" but not "single file".

**WebCompass** ([arXiv:2604.18224](https://arxiv.org/abs/2604.18224))
- **Tasks:** text, image, or video input, and generation, edit, or repair tasks, in Vue, React, and vanilla HTML.
- **Grading:** For generation, an agent-as-a-judge drives a real browser through MCP and writes targeted tests as it goes. Edit and repair tasks use a checklist LLM judge.
- **Finding:** Aesthetics is the most persistent bottleneck.

**Cookie-Bench** ([arXiv:2605.30000](https://arxiv.org/abs/2605.30000))
- **Tasks:** 1,000 WebDev queries.
- **Grading:** reference-free. The judge first takes in the page passively, then an agent explores it while video and screenshots are recorded, then it gives a holistic verdict with a failure attribution.
- **Claim:** close alignment with experts. The abstract gives no numbers.

**WebUIProof** ([arXiv:2610.02617](https://arxiv.org/abs/2610.02617))
- **Grading:** dense executable interaction tests, run by a plan-act-observe UI agent in a headless browser.
- **Finding:** Pages often render fine but fail interaction tests, especially 3D simulations.
- **Other use:** The same tests serve as an RL reward.

**JoyFrontBench** ([arXiv:2611.14952](https://arxiv.org/abs/2611.14952))
- **Tasks:** 100 problems with 764 tasks and 2,596 atomic criteria. An acceptance contract is fixed before generation.
- **Metrics:** Average Task Score (ATS) and Application Success Rate (ASR), where an application succeeds only if all its core tasks pass in the same run.
- **Results:** Under OpenHands, mean ATS was 87.7% but mean ASR only 51.5%. Rankings changed between OpenHands and OpenCode, and success varied across repeated runs.

### Human preference

**WebDev Arena** (LMArena, [blog](https://arena.ai/blog/webdev-arena), 2025)
- **Format:** Users prompt, two anonymous models each build an app, and users vote. Ratings come from a Bradley-Terry model.
- **Output:** Next.js, React, TypeScript, and Tailwind in a single file with a default export, rendered in E2B Firecracker sandboxes.
- **Data:** 103k votes before deduplication. 18% of votes were "both bad". The common failures were hallucinated or unimported libraries and code that does not compile.
- **Structured-output ablation:** Forcing JSON structured output cost 13–89 Arena points compared with free output.
- **Stated limitations:** React only, and a single-file constraint.
- [Simon Willison](https://simonwillison.net/2024/Dec/16/webdev-arena/) observed that it is really "a React, TypeScript and Tailwind benchmark". Even a "No React" prompt produced React.
- **(unverified)** That it has since been folded into "Code Arena": secondary sources only.

**WebDevJudge** (ICLR 2026, [arXiv:2510.18560](https://arxiv.org/abs/2510.18560), [repo](https://github.com/lcy2723/WebDevJudge))
- **What it measures:** how reliable LLM judges are for web development.
- **Result:** The best judge (GPT-4.1, pairwise) agreed with humans only 70.3% of the time. Judges fail at recognizing functional equivalence and at verifying feasibility.
- **Advice:** Pairwise comparison is more stable than absolute scoring.

## Success criteria in use

| Approach | Used by | Deterministic | Needs per-task authoring | Notes |
|---|---|---|---|---|
| Screenshot similarity (CLIP, SSIM, block match) | Design2Code, DesignBench | yes | a reference page | ignores behavior |
| Scripted E2E tests (Puppeteer or Playwright, Jest or Vitest) | FrontendBench, Web-Bench, SvelteBench, Next.js evals, Lawson | yes | tests | Lawson queries roles, labels, and text, not DOM structure, so the tests stay framework-neutral |
| UI agent runs natural-language test cases | WebGen-Bench, WebUIProof | no | test cases in prose | 86–94% agreement with humans (WebGen-Bench) |
| MLLM judge on screenshots, code, and a checklist | ArtifactsBench, WebCompass, DesignBench (edit) | no | a checklist | about 91% agreement with experts (ArtifactsBench), but about 70% (WebDevJudge) |
| Reference-free agent exploration | Cookie-Bench | no | none | holistic verdict |
| Human pairwise votes | WebDev Arena | no | none | expensive, and confounded by the uncontrolled prompt mix |

## Metrics

- **Pass rate:** most benchmarks report pass@1. Variants:
  - pass@k (HumanEval-style; SvelteBench).
  - Pass@2 with the error fed back (Web-Bench).
  - All-tests-pass per task (FrontendBench).
  - Whole-app success, where every core task passes in the same run (JoyFrontBench ASR). This is much lower than the mean task score: 51.5% against 87.7%.
- **Reliability (pass^k):** Anthropic's [agent-eval guide](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) (2026-01-09) separates pass@k (any of k trials succeeds) from pass^k (all k trials succeed). It recommends several trials per task, a clean environment per trial, and a reference solution that passes all graders. It treats a near-0% task as a broken task. It also recommends tracking turns, tool calls, tokens, and latency.
- **Cost, tokens, and time:**
  - [Next.js agent evals](https://nextjs.org/evals) report mean tokens (including cached input), cost (at list price), and time (excluding setup and grading) per trial, with 95% CIs, across all runs passing or failing. Grading is all-or-nothing on functional and browser UX checks.
  - [Terminal-Bench](https://www.tbench.ai/) shows cost and tokens next to its resolution rate.
  - [Token Reduction Is Not Cost Reduction](https://arxiv.org/abs/2607.12161) found that token savings correlated only weakly with billed cost (r = 0.15), because prompt-cache creation and reads dominate. It recommends **cost per successful task** as the figure of merit.
- **Output size:** Lawson reports lines of code and shipped JS in KiB. Web-gen benchmarks rarely report Page size.
- **Statistics:** Next.js uses Wilson CIs, and WebDev Arena uses Bradley-Terry with CIs. Most academic benchmarks report point estimates with no CIs. A critique of Web-Bench's framework claims makes this point **(unverified)**.

## Harness design for tool-using agents

- **Isolation:**
  - Lawson runs each agent alone in a fresh Podman container. Only `app/` is then copied into a fresh container and tested with `npm test`.
  - Next.js evals start every trial from a clean sandbox at each harness's default effort, with no retries.
  - WebDev Arena uses E2B Firecracker microVMs.
- **Agent harnesses benchmarked:**
  - Claude Code, Codex, and Pi (Next.js evals).
  - Claude Code (Lawson).
  - Bolt.diy, Aider, and OpenHands (WebGen-Bench).
  - OpenHands and OpenCode (JoyFrontBench).
  - SWE-agent on SWE-bench Multimodal ([arXiv:2410.03859](https://arxiv.org/abs/2410.03859)): 617 visual JavaScript tasks, where SWE-agent's language-agnostic tools resolved 12% against 6% for the next best system.
- **Harness infrastructure:** [Harbor](https://github.com/harbor-framework/harbor), the Terminal-Bench harness, runs Claude Code, Codex CLI, OpenHands, and other agents against containerized tasks, locally on Docker or in parallel on cloud sandboxes (Daytona, Modal, and others). **(unverified)** The task file layout: the README does not describe it.
- **Single-shot vs. agentic:** Design2Code, FrontendBench, ArtifactsBench, DesignBench, and Web-Bench are single-shot or near single-shot prompts. Only WebGen-Bench, JoyFrontBench, Next.js evals, Lawson, and SWE-bench Multimodal run tool-using agents with a shell.
- **Docs and context as a variable:**
  - Vercel's [AGENTS.md vs skills study](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals) (2026-01-27) found that an 8 KB compressed docs index in `AGENTS.md` reached a 100% pass rate. A docs skill reached 53% (the same as no docs), because the skill went uninvoked in 56% of cases. With explicit instructions to use the skill, it reached 79%. The harness and model were not stated.
  - Lawson saw official framework MCPs and skills used inconsistently. He suspects they "may be doing more harm than good" and calls this a hypothesis.

## Framework-vs-framework comparisons

| Source | Frameworks | Method | Finding | Caveat |
|---|---|---|---|---|
| Web-Bench (Appendix A.1.1) | React, Vue, Angular, Svelte | Pass@2, best of 5, E2E tests | Claude 3.7 thinking: React 60, Vue 40, Angular 50, Svelte 55. React led for most models, and Angular was lowest for several. The authors credit React's training-data volume and JSX density. | Scores move in 5-point steps, so each framework is likely one 20-task project (inference). Only the Claude 3.7 thinking row was verified verbatim, the other rows came from garbled table extraction **(partly unverified)**. No significance tests. |
| DesignBench | React, Vue, Angular, vanilla | CLIP, SSIM, compile rate | Vanilla was best, with near-perfect compile rates. React and Vue were in the middle (above 0.83 compile for top models), and Angular was worst (0.6–0.7). | Visual fidelity only, no behavior. |
| WebCompass | React, Vue, vanilla | agent judge | Vue was consistently hardest. React and vanilla led depending on the task type. | The abstract gives no numbers. |
| Lawson, [The AI cost of JavaScript frameworks](https://nolanlawson.com/2026/10/28/the-ai-cost-of-javascript-frameworks/) ([repo](https://github.com/nolanlawson/agent-framework-benchmark)) | 12 stacks, including vanilla with Vite | Claude Code with Opus 5.5 at high effort, 5 runs per stack, Playwright conformance suite, then median cost, tokens, time, LOC, JS size, and Lighthouse | Hono with htmx was cheapest ($2.67, 4.26M tokens). Vanilla cost $2.98 (5.00M tokens, 7 KiB JS). React Router cost $3.81 and SvelteKit $4.28. Angular was worst ($4.97, 9.76M tokens, 2 of 5 runs failed). | One small app. A third-party analysis found 60 of 66 pairwise cost ranges overlap **(unverified, secondary)**. Costs are API-equivalent. Lighthouse favors MPAs. |
| SvelteBench | Svelte 5 only | pass@k, with and without `llms-small.txt` | Some models scored 0% pass@1 on newer runes features **(unverified, secondary)**. | Nine tiny tasks. |
| GLM-5 report ([arXiv:2602.15763](https://arxiv.org/abs/2602.15763)) | React, Vue, Svelte | build success and interaction success | For Opus 4.5: build success React 95, Vue 100, Svelte 90 **(unverified, secondary; the section was not reached in the full text)**. | Vendor internal suite. |

No source compared Alpine or Preact head-to-head, or compared vanilla against a framework under a tool-using agent other than in Lawson's run.

## Facts most relevant to #13

These are observations, not recommendations.

- Single-file HTML output is already used by FrontendBench, Design2Code, and WebDev Arena, so existing task prompts and graders can be adapted.
- Framework-neutral E2E tests are workable: Lawson's Playwright suite queries roles, labels, and text, not DOM structure. Tests of that kind could grade a vanilla, Preact, Svelte, Alpine, or Solofold Page identically.
- The only public template that reports pass rate together with tokens, cost, and time, with CIs, across agent harnesses is the Next.js evals. A single comparable figure is cost per successful task.
- Rankings change with the harness, the number of runs, and the docs-delivery method (AGENTS.md vs skills vs MCP). Each of these needs to be pinned or treated as a variable.
- If an LLM judge is used for appearance, calibrate it against humans. Agreement ranges from about 70% (WebDevJudge) to about 91% (ArtifactsBench), and pairwise judging is more stable than absolute scoring.
- Sample sizes in the existing framework comparisons, one project or app per framework, are too small to separate frameworks with confidence.

## Unverified or partly verified

- Web-Bench per-framework rows other than Claude 3.7 thinking: the HTML table extraction was garbled, and the PDF could not be text-extracted locally.
- That WebDev Arena became "Code Arena": secondary sources only.
- The SvelteBench Svelte 5 0% figures and the GLM-5 build-success numbers: from search summaries, not read in the primary source.
- The "60 of 66 ranges overlap" analysis of Lawson's data: a third-party blog, not checked.
- The criticism that Web-Bench has no significance tests: a third-party summary. The absence of CIs in the paper is consistent with what was read.
- WebApp1K's stack, ArtifactsBench's single-file format, and Harbor's task layout: not stated in the sources read.
