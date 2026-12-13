# Solofold

A front-end web framework through which an AI agent produces a complete interactive web page as one self-contained HTML file.

## Language

**Author**:
The AI agent that writes a **Page** with Solofold, using tools such as a shell and the Solofold toolchain. Solofold is optimized for the Author, not for human readers.
_Avoid_: Developer, user

**Page**:
The single self-contained HTML file Solofold produces, with all JS, CSS, images, data and other assets inside it.
_Avoid_: App, site, bundle, output

**Library**:
A personal or team collection of components that **Authors** built in earlier sessions. Components are copied from it into a **Page**'s source rather than depended on.
_Avoid_: Registry, marketplace, package

**Companion**:
The part of Solofold that gives the **Author** exactly the framework and **Library** knowledge its current task needs, at minimal token cost.
_Avoid_: Docs, reference, assistant
