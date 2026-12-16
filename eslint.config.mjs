import js from "@eslint/js";

export default [
  { ignores: ["**/dist/**", ".local-run/**"] },
  { files: ["shared/**/*.mjs"], rules: js.configs.recommended.rules },
  {
    files: ["server/**/*.js"],
    rules: js.configs.recommended.rules,
    languageOptions: {
      globals: {
        process: "readonly",
        Buffer: "readonly",
        console: "readonly",
        URL: "readonly",
        fetch: "readonly",
      },
    },
  },
  {
    files: ["client/tests/**/*.mjs"],
    rules: js.configs.recommended.rules,
    languageOptions: {
      globals: {
        document: "readonly",
        getComputedStyle: "readonly",
        process: "readonly",
        URL: "readonly",
      },
    },
  },
  {
    files: ["client/src/**/*.{js,jsx}"],
    rules: { ...js.configs.recommended.rules, "no-unused-vars": "off" },
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: {
        window: "readonly",
        document: "readonly",
        navigator: "readonly",
        AbortController: "readonly",
        URLSearchParams: "readonly",
        Event: "readonly",
      },
    },
  },
];
