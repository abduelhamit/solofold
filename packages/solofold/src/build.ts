import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { build as viteBuild, type Plugin, type Rolldown } from "vite";

const ENTRY = "/@solofold/entry";
const MOUNT_ID = "root";

/** Builds the Project at `root` into `dist/page.html` and returns the summary to print. */
export async function build(root: string): Promise<string> {
  const { output } = (await viteBuild({
    root,
    // The pipeline is fixed: nothing in the Project configures Vite.
    configFile: false,
    envDir: false,
    publicDir: false,
    css: { postcss: {} },
    logLevel: "silent",
    // The Page and the JSX adapter share Solofold's pinned VanJS; the Project doesn't list it.
    resolve: { alias: [{ find: /^vanjs-core$/, replacement: fileURLToPath(import.meta.resolve("vanjs-core")) }] },
    oxc: { jsx: { runtime: "automatic", importSource: "solofold" } },
    build: { write: false },
    plugins: [mount(join(root, "src/page.tsx"))],
  })) as Rolldown.RolldownOutput; // `write: false` without `watch` yields one output

  const page = inline(output);
  await rm(join(root, "dist"), { recursive: true, force: true });
  await mkdir(join(root, "dist"));
  await writeFile(join(root, "dist/page.html"), page);

  const bytes = Buffer.from(page);
  // shortcut: no failure path, so the verdict is always OK, tickets "Type errors fail the build" and "Report order…" add it.
  return [
    "build: OK 0 errors, 0 warnings",
    "",
    `dist/page.html: ${bytes.length} B raw, ${gzipSync(bytes).length} B gzip, ${brotliCompressSync(bytes).length} B brotli`,
  ].join("\n");
}

/** Injects the mount point and an entry that renders the default export of `pagePath` into it. */
function mount(pagePath: string): Plugin {
  return {
    name: "solofold:mount",
    transformIndexHtml: {
      order: "pre",
      handler: () => [
        { tag: "div", attrs: { id: MOUNT_ID }, injectTo: "body" },
        { tag: "script", attrs: { type: "module", src: ENTRY }, injectTo: "body" },
      ],
    },
    resolveId: (id) => (id === ENTRY ? ENTRY : undefined),
    // A root fragment returns an array, possibly nested.
    load: (id) =>
      id === ENTRY
        ? `import Page from ${JSON.stringify(pagePath)};\ndocument.getElementById(${JSON.stringify(MOUNT_ID)}).append(...[Page()].flat(Infinity));`
        : undefined,
  };
}

/** Replaces the shell's script and stylesheet references with the bundled files' contents. */
function inline(output: Rolldown.RolldownOutput["output"]): string {
  const files = new Map(output.map((file) => [`/${file.fileName}`, file.type === "chunk" ? file.code : String(file.source)]));
  const html = files.get("/index.html")!;
  // `<\/` reads as `</` inside JS and CSS strings, but no longer ends the element.
  const escapeEndTag = (text: string, tag: string) => text.replace(new RegExp(`</(${tag})`, "gi"), "<\\/$1");
  return html
    .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g, (tag, src: string) =>
      files.has(src) ? `<script type="module">${escapeEndTag(files.get(src)!, "script")}</script>` : tag,
    )
    .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/g, (tag, href: string) =>
      files.has(href) ? `<style>${escapeEndTag(files.get(href)!, "style")}</style>` : tag,
    );
}
