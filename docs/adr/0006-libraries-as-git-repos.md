# Libraries are plain git repositories

A Library is a git repository, or a local directory, laid out as `components/<Name>/`. Each entry holds `<Name>.tsx` with a single named export, an optional `<Name>.module.css`, and optional private helper files. There is no manifest, no build step and no registry server. Each piece of metadata comes from the source:

- **Description:** the required one-line TSDoc on the export.
- **Props:** the TypeScript types.
- **Dependencies:** the imports.
- **Example:** an optional `@example`.

A Library's version is its commit. We chose this because the Author reads types well, a manifest is a second source of truth that drifts, and teams already share and review code through their git host.

## Considered Options

- **An npm package:** brings back the import dependency that copy-in exists to avoid.
- **A shadcn-style registry JSON over HTTP:** needs a build step to produce the JSON and a server to host it. The registry's metadata adds nothing that the source and its types don't already give.
- **A Library that is itself a Solofold project with a gallery Page:** validates itself, but it's heavier than a folder of components, and nobody needs the gallery.

## Consequences

- The `components/<Name>/` layout and the rules for entries are an interface: every Library ever written depends on them.
- Provenance and staleness are git facts. A copied component records `<library>@<commit>:components/<Name>` in a header line, and `solofold outdated` compares it against the Library's local clone.
- A Library can't hold anything a git repository can't hold, such as prebuilt artifacts. Nothing in v0 needs it to.
