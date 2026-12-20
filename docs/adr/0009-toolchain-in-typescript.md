# The toolchain is TypeScript, published as JavaScript

The `solofold` package's own code (the CLI, the build, the JSX runtime and the test suite) is strict TypeScript. The pinned `tsc` compiles it to ES2024 JavaScript, which every supported Node line runs, and the package publishes only that output. We compile instead of running the source through Node's type stripping because stripping can't reach every supported line. Node 22.12, the floor of the 22 line ([packaging.md](../spec/packaging.md)), doesn't strip types without a flag. And no Node line strips types under `node_modules`, where the package runs in every Project (`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`). Checked on 22.12.0 and 24.11.0 while building the [walking skeleton](https://github.com/abduelhamit/solofold/issues/36).

## Considered Options

- **Plain JavaScript:** no compile step, but the toolchain code goes unchecked.
- **TypeScript run through Node's type stripping:** no compile step, but it fails on the 22 floor and inside `node_modules` on every line.

## Consequences

- The tests compile with the source and run from the output, so CI runs the same JavaScript on every line, the 22 floor included.
- `dist/` is gitignored, so `package.json` lists the published files in `files`. Without it, npm and pnpm leave the gitignored output out of the package.
- The Node types are pinned to the 22 line, so the toolchain can't call a Node API the floor lacks without a type error.
