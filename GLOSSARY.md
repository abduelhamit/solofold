# Solofold

A front-end web framework through which an AI agent produces a complete interactive web page as one self-contained HTML file.

## Language

**Author**:
The AI agent that writes a **Page** with Solofold, using tools such as a shell and the Solofold toolchain. Solofold is optimized for the Author, not for human readers.
_Avoid_: Developer, user

**Page**:
The single self-contained HTML file Solofold produces, with all JS, CSS, images, data and other assets inside it.
_Avoid_: App, site, bundle, output

**Project**:
The directory whose source builds one **Page**.
_Avoid_: App, repo, workspace

**Render mode**:
How a **Page**'s UI reaches the reader: rendered at load (`client`), rendered once at build (`static`), or rendered at build and then taken over at load (`hydrate`).
_Avoid_: SSR, SSG, rendering strategy

**Packed Page**:
A **Page** whose content is compressed inside itself and unpacked at load.
_Avoid_: Compressed page, bundled page, minified page

**Library**:
A personal or team collection of components and **Themes** that **Authors** built in earlier sessions. Its entries are copied into a **Page**'s source rather than depended on.
_Avoid_: Registry, marketplace, package

**Design system**:
The tokens, reset and base components that Solofold itself ships for every **Page** to use. Unlike a **Library**, Solofold maintains it, and it is used in place rather than copied in.
_Avoid_: UI kit, component library

**Theme**:
A set of values for the **Design system**'s tokens that gives a **Page** its own look in light and dark. A Theme kept in a **Library** can be reused across **Pages**.
_Avoid_: Skin, palette, preset

**Task**:
A prompt asking for a **Page**, or a change to one, paired with a hidden grader that decides whether the result passes.
_Avoid_: Test case, benchmark item

**Arm**:
The toolchain configuration an **Author** works with in an evaluation, such as Solofold with or without a feature, or a baseline stack.
_Avoid_: Variant, condition

**Trial**:
One **Author** session on one **Task** in one **Arm**, graded once at its end.
_Avoid_: Run, attempt, first try

**Companion**:
The part of Solofold that gives the **Author** exactly the framework and **Library** knowledge its current task needs, at minimal token cost.
_Avoid_: Docs, reference, assistant
