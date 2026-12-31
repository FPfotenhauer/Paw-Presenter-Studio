import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import vue from "eslint-plugin-vue";

const unsafeSinks = [
  { property: "innerHTML", message: "Unsichere DOM-Senke (AGENTS.md): Textknoten/createElement verwenden." },
  { property: "outerHTML", message: "Unsichere DOM-Senke (AGENTS.md): Textknoten/createElement verwenden." },
  { property: "insertAdjacentHTML", message: "Unsichere DOM-Senke (AGENTS.md)." },
  { property: "srcdoc", message: "Unsichere DOM-Senke (AGENTS.md)." },
];

/** Paketgrenzen aus arc42 §5.1: Kernpakete kennen weder Vue noch Editor, Speicher oder Export. */
const forbidden = (names) => ({
  patterns: names.map((name) => ({ group: [name, `${name}/*`], message: `Verbotene Abhängigkeit laut arc42 §5.1: ${name}` })),
});

export default tseslint.config(
  { ignores: ["**/dist/**", "node_modules/**", "coverage/**", "test-results/**", "playwright-report/**", "examples/src/assets-data.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...vue.configs["flat/recommended"],
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": ["error", { "ts-ignore": true, "ts-nocheck": true, "ts-expect-error": "allow-with-description" }],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-restricted-properties": ["error", ...unsafeSinks],
      "vue/no-v-html": "error",
      "vue/multi-word-component-names": "off",
      "vue/max-attributes-per-line": "off",
      "vue/singleline-html-element-content-newline": "off",
      "vue/html-self-closing": "off",
      "vue/html-closing-bracket-newline": "off",
      "vue/html-indent": "off",
      "vue/first-attribute-linebreak": "off",
    },
  },
  { files: ["**/*.vue"], languageOptions: { parserOptions: { parser: tseslint.parser } } },
  { files: ["packages/model/**/*.ts"], rules: { "no-restricted-imports": ["error", forbidden(["vue", "@pps/renderer", "@pps/player", "@pps/design", "@pps/editor-core", "@pps/project-storage", "@pps/export-html", "fflate"])] } },
  { files: ["packages/design/**/*.ts"], rules: { "no-restricted-imports": ["error", forbidden(["vue", "@pps/renderer", "@pps/player", "@pps/editor-core", "@pps/project-storage", "@pps/export-html", "fflate"])] } },
  { files: ["packages/renderer/**/*.ts"], rules: { "no-restricted-imports": ["error", forbidden(["vue", "@pps/player", "@pps/editor-core", "@pps/project-storage", "@pps/export-html", "fflate"])] } },
  // Der Player importiert keine Editor-UI, History oder Speicherlogik (AGENTS.md).
  { files: ["packages/player/**/*.ts"], rules: { "no-restricted-imports": ["error", forbidden(["vue", "@pps/editor-core", "@pps/project-storage", "@pps/export-html", "@pps/editor", "fflate"])] } },
  { files: ["packages/editor-core/**/*.ts"], rules: { "no-restricted-imports": ["error", forbidden(["vue", "@pps/renderer", "@pps/player", "@pps/project-storage", "@pps/export-html", "fflate"])] } },
  { files: ["packages/project-storage/**/*.ts"], rules: { "no-restricted-imports": ["error", forbidden(["vue", "@pps/renderer", "@pps/player", "@pps/editor-core", "@pps/export-html", "@pps/design"])] } },
  { files: ["packages/export-html/**/*.ts"], rules: { "no-restricted-imports": ["error", forbidden(["vue", "@pps/editor-core", "@pps/project-storage", "fflate"])] } },
  // Tests dürfen DOM-Ausgaben lesen und Rohdaten manipulieren.
  { files: ["**/*.test.ts", "tests/**/*.ts"], rules: { "no-restricted-properties": "off", "@typescript-eslint/no-non-null-assertion": "off" } },
);
