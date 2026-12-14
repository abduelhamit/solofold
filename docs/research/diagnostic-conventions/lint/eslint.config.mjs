import tsParser from "@typescript-eslint/parser";
import van from "./van-plugin.mjs";
export default [{
  files: ["src/**/*.tsx"],
  languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
  plugins: { van },
  rules: { "van/no-static-val": "error", "van/no-val-mutation": "error" },
}];
