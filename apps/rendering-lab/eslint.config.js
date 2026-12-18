import tseslint from "typescript-eslint";

export default [
  { ignores: [".next/**", "out/**", "next-env.d.ts"] },
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts", "**/*.tsx", "**/*.mjs"],
    rules: {
      "no-constant-condition": "error",
      "no-debugger": "error",
      "no-unreachable": "error",
      "prefer-const": "error",
    },
  },
];
