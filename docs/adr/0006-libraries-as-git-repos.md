# Libraries are plain git repositories

A Library is a git repository, or a local directory, laid out as `components/<Name>/`. Each entry holds `<Name>.tsx` with a single named export, an optional `<Name>.module.css`, and optional private helper files. There is no manifest, no build step and no registry server. Each piece of metadata comes from the source:

- **Description:** the required one-line TSDoc on the export.
- **Props:** the TypeScript types.
- **Dependencies:** the imports.
- **Example:** an optional `@example`.

A Library may also hold themes as `themes/<Name>.css`. A theme starts with a one-line `/** description */` and holds one `:root` block that only sets tokens the design system defines, with both color schemes written through `light-dark()`. `solofold add <lib>/themes/<Name>` copies it to `src/themes/`, where it is an ordinary Author stylesheet in the `page` layer. Themes are the only way to reuse a theme across projects, because one project builds exactly one Page.

We chose this because the Author reads types well, a manifest is a second source of truth that drifts, and teams already share and review code through their git host.

## Considered Options

- **An npm package:** brings back the import dependency that copy-in exists to avoid.
- **A shadcn-style registry JSON over HTTP:** needs a build step to produce the JSON and a server to host it. The registry's metadata adds nothing that the source and its types don't already give.
- **A Library that is itself a Solofold project with a gallery Page:** validates itself, but it's heavier than a folder of components, and nobody needs the gallery.

## Consequences

- The `components/<Name>/` and `themes/<Name>.css` layout and the rules for entries are an interface: every Library ever written depends on them.
- Provenance doesn't depend on git, because a Library may be a plain directory. A copied entry records `<lib>:components/<Name>#<hash>` or `<lib>:themes/<Name>#<hash>` in a header line (a comment the minifier strips from a theme), where the hash covers the entry's files. `solofold outdated` compares that hash with the entry as it is in the Library now, and with the copy itself. Without the original version, a later update command can't do a three-way merge from the header alone.
- `solofold contribute` commits only when the Library is a git working copy. With a plain directory, it just writes the files.
- A Library can't hold anything a git repository can't hold, such as prebuilt artifacts. Nothing in v0 needs it to.
