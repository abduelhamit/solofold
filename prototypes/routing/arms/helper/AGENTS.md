# Page project

This project builds one self-contained HTML Page, with all JS and CSS inlined, using **VanJS 1.6 (tag functions, van.state)**.

- Read `docs/reference.md` before writing code. It's the reference for what's installed here.
- Write strict TypeScript in `src/`. The entry point is `src/main.ts`, and `index.html` mounts into `#app`. Replace the placeholder `App`.
- Style with CSS Modules: write `Foo.module.css` and import it with `import styles from "./Foo.module.css"`. Class names are typed, so an unknown class is a type error. Put global styles in a plain `.css` file imported from the entry point.
- `pnpm build` type-checks the project and builds `dist/index.html`. Run it and fix every error before you finish.
- Route with the hash (`#/…`); `pushState` to another path throws on `file://`, as do npm path routers.
- You have no browser and no network. Don't add dependencies.
