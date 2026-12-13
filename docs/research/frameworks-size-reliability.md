# Prior art: runtime size and LLM reliability of minimal UI frameworks and CSS approaches

Research for [#2](https://github.com/abduelhamit/solofold/issues/2). Collected 2026-12-13. This surfaces facts for a later decision; it does not pick one.

Terms follow [GLOSSARY.md](../../GLOSSARY.md): the **Author** is the agent, the **Page** is the single self-contained HTML file.

## Summary

- **Runtime floor dominates small Pages.** Measured per-framework, the minified cost of each extra component is about the same everywhere (roughly 460–720 B raw for the same todo component). What separates frameworks is the fixed runtime: from about 1.2 KB gzip (VanJS) and 3.7–4.7 KB (Solid, Preact) up to 10.5 KB (Svelte 5), 21 KB (Vue) and 67 KB (React).
- **"Compiled, so no runtime" no longer holds for Svelte 5.** A Svelte 5 hello world is 26.8 KB raw / 10.5 KB gzip, and the todo app is 42.4 KB raw / 16.2 KB gzip. Its compiled per-component output is no smaller than Preact's or Solid's. Solid, which also compiles, has the smallest framework floor measured.
- **The bundler matters.** The same Svelte app is 2.2x larger raw under esbuild than under Rolldown, because esbuild tree-shakes Svelte's internals less well. Solid is 25% larger raw under esbuild; the other frameworks differ by 6% or less.
- **LLM reliability tracks training-data volume, plus API churn.** Across the benchmarks found, React is the most reliable framework (highest or tied for all six models in Web-Bench). Plain HTML/CSS/JS beats React and Vue at generating and editing code in WebCompass, using 2025–2026 frontier models. Vue, Svelte, Solid and Angular rank lower or vary by model. Recent breaking releases (Svelte 5 runes, Solid 2.0 in November 2026, Tailwind v4) are a documented source of outdated-syntax errors, and the projects themselves now ship MCP servers, autofixers and agent skills to counter them.
- **Preact with `preact/compat` lets the Author write React-style code for 7.0 KB gzip** in the measured todo app, against 67.7 KB for React itself. This was measured but not browser-tested; see the caveats below.
- **For quantitative LLM-reliability data on Preact, Lit, Alpine, petite-vue, VanJS, Mithril or htmx, no published benchmark was found.** Treat any claim about them as unverified.
- **CSS:** For one todo UI, Tailwind v4 output (with preflight) totals 8.7 KB raw / 2.7 KB gzip for CSS plus markup, against 1.6 KB / 0.8 KB for hand-written plain CSS with custom-property tokens. Tailwind's floor alone (preflight plus base theme) is 4.2 KB raw / 1.4 KB gzip. Tailwind fails silently on wrong or outdated class names (exit code 0, no CSS emitted), which matters because models trained on v3 emit v3 class names.

## 1. Runtime size (measured)

### Method

- **App:** The same todo component in every framework: a text input, an Add button, a keyed list of checkbox items and a derived "N left" count. It exercises state, a derived value, list rendering and events.
- **Builds:** "Hello" is the smallest render of one `<p>`. "1 todo" is one instance of the component. "10 todo" is ten distinct copies, each with a different label so they are not byte-identical. "Per extra comp" is (10 todo − 1 todo) / 9.
- **Bundler:** Rolldown 1.4.0 with `minify: true`, `format: 'iife'`, the `production` export condition and `NODE_ENV=production`. The output is inlined into `<!doctype html><body>…<script>…</script></body>`, so the sizes are of a whole Page, including app markup for the HTML-attribute libraries. A second run used esbuild 0.28.2.
- **Compression:** Sizes are raw / gzip level 9 / brotli quality 11, in bytes, using Node `zlib`.
- **Check:** Every 1-todo Page was loaded in Chromium through Playwright. Two items were added and one was checked, and every Page rendered "1 left" with no page errors, in both the Rolldown and esbuild builds.
- **Script:** The full script is in the appendix. It is reproducible with `npm i` of the listed versions.

### Results (Rolldown, bytes raw / gzip / brotli)

| Framework (version) | Rendering / reactivity model | Hello floor | 1 todo | 10 todo | Per extra comp |
|---|---|---|---|---|---|
| Vanilla DOM (baseline) | Imperative DOM, manual redraw | 95 / 105 / 45 | 703 / 414 / 314 | 6481 / 567 / 419 | 642 / 17 / 12 |
| VanJS 1.6.2 | `van.state` (signal-like) + tag functions, no VDOM, no build step | 2543 / 1198 / 1072 | 2955 / 1414 / 1278 | 7105 / 1965 / 1656 | 461 / 61 / 42 |
| Solid 1.9.21 | Signals; JSX compiled to DOM templates (fine-grained) | 9507 / 3671 / 3335 | 12581 / 5015 / 4539 | 19072 / 5316 / 4715 | 721 / 33 / 20 |
| Preact 11.3.0 | VDOM + hooks | 10963 / 4663 / 4233 | 13731 / 5744 / 5214 | 19241 / 5921 / 5333 | 612 / 20 / 13 |
| Lit 3.3.3 | Web components; tagged-template part updates, no VDOM | 14929 / 5655 / 5103 | 15911 / 6131 / 5516 | 22252 / 6376 / 5657 | 705 / 27 / 16 |
| petite-vue 0.4.1 | HTML attributes, expressions evaluated at runtime (`new Function`), Vue reactivity | 16601 / 7018 / 6460 | 16905 / 7200 / 6609 | 19749 / 7290 / 6696 | 316 / 10 / 10 |
| Mithril 2.3.8 | VDOM, auto-redraw after events (default import includes router and XHR) | 26105 / 9448 / 8490 | 26547 / 9635 / 8660 | 30663 / 10069 / 8921 | 457 / 48 / 29 |
| Svelte 5.61.0 | Compiler + runtime signals (runes) | 26772 / 10537 / 9584 | 42428 / 16161 / 14681 | 48856 / 16481 / 14897 | 714 / 36 / 24 |
| Alpine 3.17.6 | HTML attributes, expressions evaluated at runtime (`new Function`), Vue reactivity | 54982 / 19032 / 17248 | 55344 / 19244 / 17366 | 58710 / 19338 / 17533 | 374 / 10 / 19 |
| Vue 3.5.47, precompiled templates, Options API off | VDOM with compiler hints + proxy reactivity | 56090 / 21183 / 19373 | 62118 / 23323 / 21256 | 68347 / 23573 / 21471 | 692 / 28 / 24 |
| React 19.3.1 + react-dom | VDOM + hooks | 218942 / 67389 / 58027 | 219714 / 67664 / 58351 | 226122 / 67852 / 58438 | 712 / 21 / 10 |
| htmx 2.0.11 (shipped `htmx.min.js` only) | Hypermedia: swaps HTML returned by HTTP requests | 52182 / 16882 / 15259 | n/a | n/a | n/a |

The following were measured as JavaScript only (without the roughly 50 B Page wrapper) and were not browser-tested:

| Variant | 1 todo, JS only |
|---|---|
| The React todo source unchanged, with `react` and `react-dom/client` aliased to `preact/compat` | 16805 / 6992 / 6399 |
| Preact + `@preact/signals` 2.12.0 instead of hooks | 21552 / 8425 / 7681 |

### esbuild versus Rolldown

The esbuild run (same sources) differs as follows:

- **Svelte:** The hello Page is 58702 / 22009 / 19780 and the 1-todo Page 74640 / 28056 / 25147, about 2.2x the Rolldown raw size. A metafile shows esbuild keeping `errors.js`, `warnings.js`, `custom-element.js` and `legacy-client.js`.
- **Solid:** The hello Page is 11918 / 4769 / 4341 (+25% raw).
- **Others:** Within about 0–6% of Rolldown.

The Solofold toolchain's bundler choice therefore moves the Svelte numbers more than the framework comparison does.

### Observations

- **Per-component cost converges.** The raw slope runs from about 460 B (VanJS, Mithril) to about 720 B (Solid, Svelte, React), so it reflects the component's source more than the framework. The gzip and brotli slopes (10–60 B) are unrealistically low because the ten copies are near-identical; real, distinct components compress far less. On raw bytes, the primary metric, no compiled framework overtakes a small-runtime framework within the range a single Page plausibly reaches.
- **Runtime-in-HTML libraries cost the least per component** (Alpine, petite-vue: 316–374 B raw), because the app is plain markup. However:
  - Their floors are 16.6 KB (petite-vue) and 55 KB (Alpine) raw.
  - Both evaluate expressions with `new Function`. Alpine ships a separate CSP build for that reason.
  - Their expressions sit in HTML attributes, outside the reach of the TypeScript type checker. This conflicts with "the Author writes strict TypeScript".
  - petite-vue's last npm publish was 2022-05-12 (`npm view petite-vue time.modified`).
- **htmx needs HTTP endpoints that return HTML.** A self-contained Page has no server, so htmx does not fit Solofold's model without a request-interception layer. This is an analysis, not a measurement.
- **Not measured:**
  - Solid 2.0. `solid-js@2.0.0` was published 2026-11-17 (npm `time`), but `babel-preset-solid` is still 1.9.19 on `latest` with 2.0 only as `2.0.0-rc.2` on `next`.
  - Vue 3.6 Vapor mode. `vue@3.6.0` is at `rc.19`; `latest` is 3.5.47.
  - Both are compile-time approaches that could change the picture.

## 2. LLM reliability evidence

### Benchmarks that compare frameworks

**Web-Bench** (Xu et al., ByteDance, May 2025, [arXiv:2505.07473](https://arxiv.org/abs/2505.07473), [repo](https://github.com/bytedance/web-bench)):

- **Setup:** React, Vue, Angular and Svelte projects with the same 20 sequential tasks, validated by end-to-end tests. Results are pass@2 (a retry with the build or test error as context), best of five.
- **Svelte version:** The Svelte project pins `svelte ^5.15.0` (`projects/svelte/package.json`), so this is Svelte 5.
- **Sample size:** One task is 5 points.
- **Results:** Table from the paper's appendix:

| Model | React | Vue | Angular | Svelte |
|---|---|---|---|---|
| Claude 3.7 Sonnet (thinking) | 60 | 40 | 50 | 55 |
| Claude 3.7 Sonnet | 65 | 30 | 40 | 25 |
| Doubao 1.5 Pro (thinking) | 50 | 40 | 25 | 40 |
| Doubao 1.5 Pro | 35 | 35 | 5 | 10 |
| GPT-4o | 35 | 30 | 5 | 20 |
| DeepSeek-R1 | 40 | 30 | 30 | 40 |

- **Authors' explanations:** React has the largest training dataset, and "JSX … combines JavaScript and HTML, thereby enhancing data density". Vue and Svelte "exhibit similarities to HTML grammar and demonstrate superior performance in certain models". Angular "features the most complex grammar".
- **State libraries:** Zustand scored highest, which the authors attribute to popularity and a simple API. They also report the MobX pitfall of forgetting the `observer` wrapper.
- **CSS:** Web-Bench has Tailwind, UnoCSS, Sass, Less, Stylus and styled-components projects, but the paper reports no per-project pass rates for them that I could find.

**WebCompass** ([arXiv:2604.18224](https://arxiv.org/abs/2604.18224), April 2026):

- **Setup:** GPT-5.2, Gemini-3-Pro-Preview, Claude Opus 4.5 and Qwen3-VL-235B, on a 180-task subset, each task completed in React, Vue and Vanilla (plain HTML/CSS/JS).
- **Results:**
  - "Vanilla dominates Generation and Editing, but not Repair." The authors attribute this to the "absence of build toolchains, framework-specific syntax (e.g., JSX, template directives), and component lifecycle conventions".
  - In Repair, React sometimes wins; GPT-5.2's best Repair score was with React.
  - "Vue consistently underperforms." The authors hypothesize the cause is the single-file component format mixing three syntaxes.
  - Open models show the same pattern at a lower ceiling.

**The Matthew Effect of AI Programming Assistants** ([arXiv:2509.23261](https://arxiv.org/abs/2509.23261), ICLR 2026):

- **Setup:** 17 full-stack tasks built by agents (Cursor and CodeBuddy with Claude 4 Sonnet, Copilot with GPT-5) in six stacks, with raw error messages fed back.
- **Results:** "Vue+Spring, React+Express, and Django consistently solved the majority … often within 1–3 attempts. … Svelte+FastAPI and SolidJS+Actix exhibited far higher failure rates; many tasks required more than five attempts or could not be completed at all."
- **Caveat:** The front-end result is confounded with the backend: Solid is paired with Rust/Actix.
- **Language level:** Failures in low-resource languages are dominated by compile errors, against wrong answers in popular languages.

**DesignBench** ([arXiv:2506.06251](https://arxiv.org/abs/2506.06251)):

- **Setup:** Screenshot-to-code generation, editing and repair in React, Vue, Angular and vanilla HTML/CSS.
- **Results:** The abstract reports "framework-specific limitations" without numbers.
- **Unverified:** A secondary write-up says Angular scored lowest and React and Vue above 0.83. I did not check this against the paper body.

**Library-preference bias** (Twist et al., [arXiv:2503.17181](https://arxiv.org/abs/2503.17181), Findings of ACL 2026):

- **Findings:** LLMs over-use popular libraries; in up to 45% of cases the library was unnecessary. They also default to Python even where it is a poor fit.
- **Relevance:** The study is not front-end specific, but it supports the general pattern: models favor familiarity over suitability.

### Version churn and the vendors' own countermeasures

**Svelte 5.** The official AI docs ([svelte.dev/docs/ai](https://svelte.dev/docs/ai/llms.txt)) ship four pieces, aimed at "common generative AI pitfalls":

- an MCP server (`@sveltejs/mcp`, tools `get-documentation` and `svelte-autofixer`),
- agent skills,
- a `svelte-file-editor` subagent,
- AGENTS.md instructions.

The autofixer's examples target Svelte 4 patterns (`on:click`, `export let`, `<slot>`), and the skill says "Always use runes mode for new code". A Svelte-only LLM benchmark, [SvelteBench](https://github.com/khromov/svelte-bench) (HumanEval-style pass@k), also exists; it has no cross-framework baseline.

**Solid.**

- The docs say "destructuring props is not recommended as it can break reactivity" ([solid-docs source](https://github.com/solidjs/solid-docs/blob/main/src/routes/(0)concepts/(0)components/(2)props.mdx)). This is a likely trap for models trained mostly on React, where destructuring props is idiomatic. That is an inference; I found no measurement of it.
- Solid 2.0 (2026-11-17) is a major release: "Async everywhere", "Update to R3 based signals", and a new package layout and compiler ([CHANGELOG](https://github.com/solidjs/solid/blob/main/packages/solid/CHANGELOG.md)).
- Solid 2.0 ships an agent repair skill inside the package (`node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`), and dev diagnostics point to it.

**Tailwind v4.** The [upgrade guide](https://tailwindcss.com/docs/upgrade-guide) lists the breaking changes from v3:

- `@tailwind` directives are replaced by `@import "tailwindcss"`.
- The JS config is "no longer detected automatically".
- Renames: `shadow-sm` to `shadow-xs`, `shadow` to `shadow-sm`, `rounded` to `rounded-sm`, `outline-none` to `outline-hidden`, and `ring` from 3px to 1px.
- `bg-opacity-*` and similar utilities are removed.
- v4 targets Safari 16.4+, Chrome 111+ and Firefox 128+.

Many community posts report agents emitting v3 patterns into v4 projects (for example [ofershap/tailwind-best-practices](https://github.com/ofershap/tailwind-best-practices)). That evidence is anecdotal and unquantified.

Measured here: Tailwind v4.3.5 given `bg-opacity-50` and `foo-bar` emits nothing for them, warns about nothing and exits 0. A wrong class is a silent visual bug, not a build error.

### CSS approaches and LLMs

**WebSight** (Hugging Face, [arXiv:2403.09029](https://arxiv.org/abs/2403.09029)) switched its synthetic dataset from plain CSS to Tailwind:

- **Reasons:** "employing standalone code is preferable to managing separate files. In this context, Tailwind CSS emerges as an ideal solution." The v0.2 announcement says it is "much more compact".
- **Cost:** The fine-tuned model then made errors not seen with the plain-CSS version. The authors hypothesize that Tailwind "has less frequent occurrence in the pre-training data … the LLM has bigger challenges in fully mastering its syntax". That was 2024, with a small base model.

No benchmark was found that compares LLM success with utility classes against scoped CSS or plain CSS with tokens on the same tasks.

## 3. CSS output size (measured)

### Method

The same todo UI (heading, form, list, two items, footer, hover and focus states, dark mode) was styled two ways:

- **Tailwind v4.3.5:** `@tailwindcss/cli --minify`, with `source(none)` plus an explicit `@source`, so only this markup is scanned.
- **Plain CSS:** Hand-written, with `:root` custom-property tokens, minified with esbuild.

Bytes are raw / gzip level 9 / brotli.

| Approach | CSS | Markup | `<style>` + markup |
|---|---|---|---|
| Tailwind v4, full (`@import "tailwindcss"`, includes preflight) | 7667 / 2429 / 2079 | 1012 / 426 / 336 | 8694 / 2742 / 2345 |
| Tailwind v4, theme + utilities, no preflight | 3798 / 1338 / 1126 | 1012 / 426 / 336 | 4825 / 1658 / 1382 |
| Tailwind v4 floor (page with no utilities) | 4165 / 1404 / 1174 | n/a | n/a |
| Plain CSS + custom-property tokens | 1234 / 590 / 485 | 332 / 197 / 150 | 1581 / 767 / 614 |

Notes:

- **The comparison is not symmetric.** The plain-CSS version has only a minimal reset (`box-sizing`, `margin`), against Tailwind's full preflight.
- **Growth.** Utility CSS grows with the number of distinct utilities used, and the markup grows with every element. Plain CSS grows with selectors, while its markup stays lean. Raw size is the primary metric, and it is where class-heavy markup costs the most; gzip narrows the gap.
- **Scoped CSS** (Svelte or Vue `scoped`, which add a hash class per element and selector; Lit, which uses Shadow DOM) was not measured.
- **Native scoping** is available in evergreen browsers. Per `@mdn/browser-compat-data`:
  - `@scope`: Chrome 118, Firefox 146, Safari 26.4
  - CSS nesting: Chrome 120, Firefox 117, Safari 17.2
  - `@layer`: Chrome 99, Firefox 97, Safari 15.4
  - Container queries: Chrome 105, Firefox 110, Safari 16

## 4. Neutral comparison

| Option | Floor, gzip (raw) | Model | Author writes typed TS? | Published LLM evidence | Churn risk |
|---|---|---|---|---|---|
| Vanilla DOM | ~0.1 KB | Imperative | Yes | Best for generation and editing in WebCompass | None |
| VanJS | 1.2 KB (2.5 KB) | Signal-like + tag functions | Yes | None found | Low |
| Solid 1.9 | 3.7 KB (9.5 KB) | Signals, compiled JSX | Yes (JSX) | Weak in the Matthew study (confounded) | High: 2.0 released Nov 2026 |
| Preact | 4.7 KB (11.0 KB) | VDOM + hooks | Yes (JSX) | None direct; can run React code via compat (7.0 KB gzip for the todo app) | Low |
| Lit | 5.7 KB (14.9 KB) | Web components + templates | Yes | None found | Low |
| petite-vue | 7.0 KB (16.6 KB) | Runtime attribute expressions | No (expressions in HTML) | None found | Unmaintained since 2022 |
| Mithril | 9.4 KB (26.1 KB) | VDOM | Yes | None found | Low |
| Svelte 5 | 10.5 KB (26.8 KB) | Compiler + signals | Partly (`lang="ts"` in `.svelte`) | Mixed in Web-Bench; weak in the Matthew study; vendor ships autofixer | Medium: runes vs Svelte 4 |
| Alpine | 19.0 KB (55.0 KB) | Runtime attribute expressions | No | None found | Low |
| Vue 3.5 | 21.2 KB (56.1 KB) | VDOM + proxy reactivity | Partly (SFC) | Lowest of React, Vue and Vanilla in WebCompass; mid-table in Web-Bench | Medium: Vapor mode coming |
| React 19 | 67.4 KB (218.9 KB) | VDOM + hooks | Yes (JSX) | Highest or tied in all six Web-Bench models; strong in the Matthew study | Low |
| htmx | 16.9 KB (52.2 KB) | Server-driven hypermedia | n/a | None found | Needs a server, so it does not fit a self-contained Page |
| Tailwind v4 (CSS) | 1.4 KB floor (4.2 KB) | Utility classes | n/a | Compact for single files (WebSight); silent failure on v3 names | Medium: v3 to v4 renames |
| Plain CSS + tokens | ~0 | Native cascade | n/a | No direct benchmark | None |

## Unverified or open

- **DesignBench numbers:** The per-framework numbers come from a secondary summary, not the paper body.
- **CSS projects in Web-Bench:** The repo has them, but I found no per-project results for them.
- **No LLM benchmark data** was found for Preact, Lit, Alpine, petite-vue, VanJS, Mithril or htmx.
- **Unmeasured versions:** Solid 2.0 and Vue 3.6 Vapor were not measured.
- **Untested variants:** The `preact/compat` and `@preact/signals` variants were not browser-tested.
- **Benchmark age:** All benchmark model generations are at least six months old relative to this note. Results on current models may differ, especially for frameworks whose APIs changed recently.
- **Single-app basis:** The size numbers come from one small app. Larger Pages use more framework features, as seen in Svelte's jump from the hello Page to the todo Page.

## Appendix: measurement script

<details>
<summary><code>build.mjs</code> (run with <code>node build.mjs</code> for esbuild, <code>BUNDLER=rolldown node build.mjs</code> for Rolldown)</summary>

Dependencies: `esbuild@0.28.2 rolldown@1.4.0 @babel/core babel-preset-solid@1.9.19 solid-js@1.9.21 svelte@5.61.0 vue@3.5.47 preact@11.3.0 react@19.3.1 react-dom@19.3.1 lit@3.3.3 alpinejs@3.17.6 petite-vue@0.4.1 vanjs-core@1.6.2 mithril@2.3.8 htmx.org@2.0.11`.

```js
// Measures minified raw / gzip / brotli size of (a) a hello-world floor, (b) a todo app,
// (c) per-component slope (10 distinct todo components minus 1), per framework.
import * as esbuild from 'esbuild';
import { rolldown } from 'rolldown';
import { transformAsync } from '@babel/core';
import { compile as svelteCompile } from 'svelte/compiler';
import { compileTemplate } from 'vue/compiler-sfc';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT = path.resolve('out-' + (process.env.BUNDLER ?? 'esbuild'));
fs.rmSync(OUT, { recursive: true, force: true });

const sizes = (s) => {
  const b = Buffer.from(s);
  return {
    raw: b.length,
    gz: zlib.gzipSync(b, { level: 9 }).length,
    br: zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  };
};

// Todo component body variants. `i` makes each copy distinct (labels, names) so compression cannot fold them trivially.
const fw = {
  vanilla: {
    comp: (i) => [`C${i}.js`, `export function C${i}(root){const s={todos:[],text:''};const el=document.createElement('div');el.innerHTML='<input><button>Add ${i}</button><ul></ul><p></p>';root.append(el);const [inp,btn,ul,p]=el.children;
const draw=()=>{ul.replaceChildren(...s.todos.map(t=>{const li=document.createElement('li');const l=document.createElement('label');const c=document.createElement('input');c.type='checkbox';c.checked=t.done;c.onchange=()=>{t.done=!t.done;draw()};l.append(c,t.text);li.append(l);return li}));p.textContent=s.todos.filter(t=>!t.done).length+' left in list ${i}'};
inp.oninput=e=>s.text=e.target.value;btn.onclick=()=>{s.todos.push({id:Date.now(),text:s.text,done:false});s.text='';inp.value='';draw()};draw()}`],
    entry: (n) => [...Array(n).keys()].map((i) => `import {C${i}} from './C${i}.js';`).join('') + [...Array(n).keys()].map((i) => `C${i}(document.body);`).join(''),
    hello: `document.body.textContent='Hello';`,
  },
  react: {
    jsx: 'react',
    comp: (i) => [`C${i}.jsx`, `import {useState} from 'react';export function C${i}(){const [todos,setTodos]=useState([]);const [text,setText]=useState('');
return <div><input value={text} onInput={e=>setText(e.target.value)}/><button onClick={()=>{setTodos([...todos,{id:Date.now(),text,done:false}]);setText('')}}>Add ${i}</button>
<ul>{todos.map(t=><li key={t.id}><label><input type="checkbox" checked={t.done} onChange={()=>setTodos(todos.map(x=>x===t?{...x,done:!x.done}:x))}/>{t.text}</label></li>)}</ul>
<p>{todos.filter(t=>!t.done).length} left in list ${i}</p></div>}`],
    entry: (n) => `import {createRoot} from 'react-dom/client';` + [...Array(n).keys()].map((i) => `import {C${i}} from './C${i}.jsx';`).join('') + `createRoot(document.body).render(<>${[...Array(n).keys()].map((i) => `<C${i}/>`).join('')}</>);`,
    hello: `import {createRoot} from 'react-dom/client';createRoot(document.body).render(<p>Hello</p>);`,
    ext: 'jsx',
  },
  preact: {
    jsx: 'preact',
    comp: (i) => [`C${i}.jsx`, `import {useState} from 'preact/hooks';export function C${i}(){const [todos,setTodos]=useState([]);const [text,setText]=useState('');
return <div><input value={text} onInput={e=>setText(e.target.value)}/><button onClick={()=>{setTodos([...todos,{id:Date.now(),text,done:false}]);setText('')}}>Add ${i}</button>
<ul>{todos.map(t=><li key={t.id}><label><input type="checkbox" checked={t.done} onChange={()=>setTodos(todos.map(x=>x===t?{...x,done:!x.done}:x))}/>{t.text}</label></li>)}</ul>
<p>{todos.filter(t=>!t.done).length} left in list ${i}</p></div>}`],
    entry: (n) => `import {render} from 'preact';` + [...Array(n).keys()].map((i) => `import {C${i}} from './C${i}.jsx';`).join('') + `render(<>${[...Array(n).keys()].map((i) => `<C${i}/>`).join('')}</>,document.body);`,
    hello: `import {render} from 'preact';render(<p>Hello</p>,document.body);`,
    ext: 'jsx',
  },
  solid: {
    babel: true,
    comp: (i) => [`C${i}.jsx`, `import {createSignal,For} from 'solid-js';export function C${i}(){const [todos,setTodos]=createSignal([]);const [text,setText]=createSignal('');
return <div><input value={text()} onInput={e=>setText(e.currentTarget.value)}/><button onClick={()=>{setTodos([...todos(),{id:Date.now(),text:text(),done:false}]);setText('')}}>Add ${i}</button>
<ul><For each={todos()}>{t=><li><label><input type="checkbox" checked={t.done} onChange={()=>setTodos(todos().map(x=>x===t?{...x,done:!x.done}:x))}/>{t.text}</label></li>}</For></ul>
<p>{todos().filter(t=>!t.done).length} left in list ${i}</p></div>}`],
    entry: (n) => `import {render} from 'solid-js/web';` + [...Array(n).keys()].map((i) => `import {C${i}} from './C${i}.jsx';`).join('') + `render(()=><>${[...Array(n).keys()].map((i) => `<C${i}/>`).join('')}</>,document.body);`,
    hello: `import {render} from 'solid-js/web';render(()=><p>Hello</p>,document.body);`,
    ext: 'jsx',
  },
  svelte: {
    comp: (i) => [`C${i}.svelte`, `<script>let todos=$state([]);let text=$state('');function add(){todos.push({id:Date.now(),text,done:false});text=''}let left=$derived(todos.filter(t=>!t.done).length);</script>
<div><input bind:value={text}/><button onclick={add}>Add ${i}</button>
<ul>{#each todos as t (t.id)}<li><label><input type="checkbox" bind:checked={t.done}/>{t.text}</label></li>{/each}</ul>
<p>{left} left in list ${i}</p></div>`],
    entry: (n) => `import {mount} from 'svelte';` + [...Array(n).keys()].map((i) => `import C${i} from './C${i}.svelte';mount(C${i},{target:document.body});`).join(''),
    helloFiles: { 'H.svelte': `<p>Hello</p>` },
    hello: `import {mount} from 'svelte';import H from './H.svelte';mount(H,{target:document.body});`,
  },
  'vue (compiled templates)': {
    comp: (i) => [`C${i}.js`, `import {ref,computed} from 'vue';import {render} from './T${i}.js';export const C${i}={render,setup(){const todos=ref([]);const text=ref('');const left=computed(()=>todos.value.filter(t=>!t.done).length);const add=()=>{todos.value.push({id:Date.now(),text:text.value,done:false});text.value=''};return {todos,text,left,add}}}`],
    vueTpl: (i) => `<div><input v-model="text"/><button @click="add">Add ${i}</button><ul><li v-for="t in todos" :key="t.id"><label><input type="checkbox" v-model="t.done"/>{{t.text}}</label></li></ul><p>{{left}} left in list ${i}</p></div>`,
    entry: (n) => `import {createApp,h} from 'vue';` + [...Array(n).keys()].map((i) => `import {C${i}} from './C${i}.js';`).join('') + `createApp({render:()=>[${[...Array(n).keys()].map((i) => `h(C${i})`).join(',')}]}).mount(document.body);`,
    hello: `import {createApp,h} from 'vue';createApp({render:()=>h('p','Hello')}).mount(document.body);`,
  },
  lit: {
    comp: (i) => [`C${i}.js`, `import {LitElement,html} from 'lit';customElements.define('todo-${i}',class extends LitElement{static properties={todos:{state:true},text:{state:true}};constructor(){super();this.todos=[];this.text=''}
render(){return html\`<div><input .value=\${this.text} @input=\${e=>this.text=e.target.value}><button @click=\${()=>{this.todos=[...this.todos,{id:Date.now(),text:this.text,done:false}];this.text=''}}>Add ${i}</button><ul>\${this.todos.map(t=>html\`<li><label><input type="checkbox" .checked=\${t.done} @change=\${()=>{this.todos=this.todos.map(x=>x===t?{...x,done:!x.done}:x)}}>\${t.text}</label></li>\`)}</ul><p>\${this.todos.filter(t=>!t.done).length} left in list ${i}</p></div>\`}});`],
    entry: (n) => [...Array(n).keys()].map((i) => `import './C${i}.js';document.body.append(document.createElement('todo-${i}'));`).join(''),
    hello: `import {LitElement,html} from 'lit';customElements.define('x-h',class extends LitElement{render(){return html\`<p>Hello</p>\`}});document.body.append(document.createElement('x-h'));`,
  },
  vanjs: {
    comp: (i) => [`C${i}.js`, `import van from 'vanjs-core';const {div,input,button,ul,li,label,p}=van.tags;export const C${i}=()=>{const todos=van.state([]);const text=van.state('');
return div(input({value:text,oninput:e=>text.val=e.target.value}),button({onclick:()=>{todos.val=[...todos.val,{id:Date.now(),text:text.val,done:false}];text.val=''}},'Add ${i}'),
()=>ul(todos.val.map(t=>li(label(input({type:'checkbox',checked:t.done,onchange:()=>todos.val=todos.val.map(x=>x===t?{...x,done:!x.done}:x)}),t.text)))),
p(()=>todos.val.filter(t=>!t.done).length+' left in list ${i}'))}`],
    entry: (n) => `import van from 'vanjs-core';` + [...Array(n).keys()].map((i) => `import {C${i}} from './C${i}.js';van.add(document.body,C${i}());`).join(''),
    hello: `import van from 'vanjs-core';van.add(document.body,van.tags.p('Hello'));`,
  },
  mithril: {
    comp: (i) => [`C${i}.js`, `import m from 'mithril';let todos=[],text='';export const C${i}={view:()=>m('div',m('input',{value:text,oninput:e=>text=e.target.value}),m('button',{onclick:()=>{todos.push({id:Date.now(),text,done:false});text=''}},'Add ${i}'),m('ul',todos.map(t=>m('li',{key:t.id},m('label',m('input[type=checkbox]',{checked:t.done,onchange:()=>t.done=!t.done}),t.text)))),m('p',todos.filter(t=>!t.done).length+' left in list ${i}'))};`],
    entry: (n) => `import m from 'mithril';` + [...Array(n).keys()].map((i) => `import {C${i}} from './C${i}.js';`).join('') + `m.mount(document.body,{view:()=>[${[...Array(n).keys()].map((i) => `m(C${i})`).join(',')}]});`,
    hello: `import m from 'mithril';m.render(document.body,m('p','Hello'));`,
  },
  // Runtime-in-HTML libraries: app lives in markup; JS entry only starts the runtime.
  alpine: {
    markup: (i) => `<div x-data="{todos:[],text:''}"><input x-model="text"><button @click="todos.push({id:Date.now(),text,done:false});text=''">Add ${i}</button><ul><template x-for="t in todos" :key="t.id"><li><label><input type="checkbox" x-model="t.done"><span x-text="t.text"></span></label></li></template></ul><p><span x-text="todos.filter(t=>!t.done).length"></span> left in list ${i}</p></div>`,
    hello: `import Alpine from 'alpinejs';Alpine.start();`,
    entry: () => `import Alpine from 'alpinejs';Alpine.start();`,
  },
  'petite-vue': {
    markup: (i) => `<div v-scope="{todos:[],text:''}"><input v-model="text"><button @click="todos.push({id:Date.now(),text,done:false});text=''">Add ${i}</button><ul><li v-for="t in todos" :key="t.id"><label><input type="checkbox" v-model="t.done">{{t.text}}</label></li></ul><p>{{todos.filter(t=>!t.done).length}} left in list ${i}</p></div>`,
    hello: `import {createApp} from 'petite-vue';createApp().mount();`,
    entry: () => `import {createApp} from 'petite-vue';createApp().mount();`,
  },
};

async function bundle(name, dir, entrySrc, f) {
  const ext = f.ext ?? 'js';
  fs.writeFileSync(path.join(dir, `main.${ext}`), entrySrc);
  const plugins = [];
  if (f.babel) plugins.push({ name: 'solid', setup(b) { b.onLoad({ filter: /\.jsx$/ }, async (a) => ({ contents: (await transformAsync(fs.readFileSync(a.path, 'utf8'), { presets: ['babel-preset-solid'], filename: a.path })).code, loader: 'js' })); } });
  plugins.push({ name: 'svelte', setup(b) { b.onLoad({ filter: /\.svelte$/ }, (a) => ({ contents: svelteCompile(fs.readFileSync(a.path, 'utf8'), { filename: a.path, generate: 'client' }).js.code, loader: 'js' })); } });
  if (process.env.BUNDLER === 'rolldown') {
    const svelteP = { name: 'svelte', load(id) { if (id.endsWith('.svelte')) return { code: svelteCompile(fs.readFileSync(id, 'utf8'), { filename: id, generate: 'client' }).js.code, moduleType: 'js' }; } };
    const solidP = { name: 'solid', async load(id) { if (f.babel && id.endsWith('.jsx')) return { code: (await transformAsync(fs.readFileSync(id, 'utf8'), { presets: ['babel-preset-solid'], filename: id })).code, moduleType: 'js' }; } };
    const b = await rolldown({ input: path.join(dir, `main.${ext}`), platform: 'browser', plugins: [svelteP, solidP], logLevel: 'silent',
      resolve: { conditionNames: ['production', 'svelte', 'browser', 'import', 'module', 'default'] },
      transform: { jsx: f.jsx ? { runtime: 'automatic', importSource: f.jsx } : undefined, define: { 'process.env.NODE_ENV': '"production"', __VUE_OPTIONS_API__: 'false', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false' } } });
    const o = await b.generate({ format: 'iife', minify: true, comments: { legal: false } });
    return o.output[0].code;
  }
  const r = await esbuild.build({
    entryPoints: [path.join(dir, `main.${ext}`)], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022',
    jsx: f.jsx ? 'automatic' : undefined, jsxImportSource: f.jsx, define: { 'process.env.NODE_ENV': '"production"', __VUE_OPTIONS_API__: 'false', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false' },
    conditions: ['production', 'svelte'], nodePaths: [path.resolve('node_modules')], plugins, legalComments: 'none',
  });
  return r.outputFiles[0].text;
}

async function build(name, f, kind, n) {
  const dir = path.join(OUT, name.replace(/\W+/g, '_'), `${kind}${n ?? ''}`);
  fs.mkdirSync(dir, { recursive: true });
  let markup = '';
  let entry;
  if (kind === 'hello') {
    for (const [k, v] of Object.entries(f.helloFiles ?? {})) fs.writeFileSync(path.join(dir, k), v);
    entry = f.hello;
    if (f.markup) markup = `<p>Hello</p>`;
  } else {
    for (let i = 0; i < n; i++) {
      if (f.comp) { const [fn, src] = f.comp(i); fs.writeFileSync(path.join(dir, fn), src); }
      if (f.vueTpl) fs.writeFileSync(path.join(dir, `T${i}.js`), compileTemplate({ source: f.vueTpl(i), id: `t${i}`, filename: `T${i}.vue` }).code);
      if (f.markup) markup += f.markup(i);
    }
    entry = f.entry(n);
  }
  const js = await bundle(name, dir, entry, f);
  const page = `<!doctype html><body>${markup}<script>${js}</script></body>`;
  fs.writeFileSync(path.join(dir, 'page.html'), page);
  return { js: sizes(js), page: sizes(page) };
}

const rows = [];
for (const [name, f] of Object.entries(fw)) {
  const hello = await build(name, f, 'hello');
  const one = await build(name, f, 'todo', 1);
  const ten = await build(name, f, 'todo', 10);
  const slope = (k) => Math.round((ten.page[k] - one.page[k]) / 9);
  rows.push({ name, hello: hello.page, one: one.page, ten: ten.page, slope: { raw: slope('raw'), gz: slope('gz'), br: slope('br') } });
}
// htmx: runtime only (needs a server or interception to do anything; not comparable as an app).
const htmx = fs.readFileSync('node_modules/htmx.org/dist/htmx.min.js', 'utf8');
rows.push({ name: 'htmx (runtime file only)', hello: sizes(htmx) });

const fmt = (s) => (s ? `${s.raw} / ${s.gz} / ${s.br}` : 'n/a');
console.log('| Framework | Hello floor (raw / gz / br) | 1 todo comp | 10 todo comps | Per extra comp |');
console.log('|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.name} | ${fmt(r.hello)} | ${fmt(r.one)} | ${fmt(r.ten)} | ${fmt(r.slope)} |`);
```

</details>
