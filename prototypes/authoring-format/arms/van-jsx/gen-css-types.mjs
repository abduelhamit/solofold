// Typed CSS Modules (ADR 0001): writes Foo.module.d.css.ts next to each Foo.module.css,
// so a misspelled class name is a type error.
import { readFileSync, writeFileSync, globSync } from "node:fs";
import { transform } from "lightningcss";

for (const file of globSync("src/**/*.module.css")) {
  const { exports } = transform({ filename: file, code: readFileSync(file), cssModules: true });
  const keys = Object.keys(exports ?? {}).map((k) => `  readonly ${JSON.stringify(k)}: string;`);
  writeFileSync(
    file.replace(/\.css$/, ".d.css.ts"),
    `declare const styles: {\n${keys.join("\n")}\n};\nexport default styles;\n`,
  );
}
