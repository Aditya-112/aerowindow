import js from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";
export default tseslint.config(
  {
    ignores: [
      ".tools/**",
      ".lambda/**",
      ".data/**",
      "dist/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
      ".aws-sam/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: { "@typescript-eslint/no-explicit-any": "error" },
  },
);
