# The toolchain is plain JavaScript

The `solofold` package's own code (the CLI, the build, the JSX runtime and the test suite) is plain ESM JavaScript that Node runs as it is. The Author still writes strict TypeScript; this decision covers only the toolchain. We chose it because TypeScript source can't run in the package without a compile step. Node 22.12, the floor of the 22 line ([packaging.md](../spec/packaging.md)), doesn't strip types without a flag. Newer lines do, but no Node line strips types under `node_modules`, where the package runs in every Project (`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`). Checked on 22.12.0 and 24.11.0 while building the [walking skeleton](https://github.com/abduelhamit/solofold/issues/36).

## Considered Options

- **TypeScript compiled to JavaScript before publishing:** typed toolchain code, but a compile step between every edit and every test run, and tests that run against build output rather than source.
- **TypeScript run through Node's type stripping:** no compile step, but it fails on the 22 floor and inside `node_modules` on every line.

## Consequences

- The toolchain code isn't type-checked. Once TypeScript is pinned for the build's own type-check ([build.md](../spec/build.md)), `tsc --checkJs` with JSDoc types can check it at no dependency cost.
- The typings the Author compiles against, such as the JSX adapter's element types and the VanJS typings, ship as hand-written `.d.ts` files beside the JavaScript.
