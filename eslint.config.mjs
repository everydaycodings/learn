import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Reader exercises: starters are unfinished on purpose.
    "content/**/exercises/**",
    // Example backends with their own dependencies, checked by examples/auth-e2e/check.sh.
    "examples/**",
  ]),
]);

export default eslintConfig;
