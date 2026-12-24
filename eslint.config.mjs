import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import jsxA11y from "eslint-plugin-jsx-a11y";

// eslint-config-next already registers the jsx-a11y plugin; this only raises
// its recommended rules to errors.
const a11yRules = Object.fromEntries(
  Object.entries(jsxA11y.flatConfigs.recommended.rules).map(([name, rule]) => {
    const [level, ...options] = [rule].flat();
    const isOff = level === "off" || level === 0;
    return [name, [isOff ? "off" : "error", ...options]];
  }),
);

const config = [
  {
    ignores: [
      ".next/**",
      "coverage/**",
      "next-env.d.ts",
      "lib/db/generated/**",
      ".claude/**",
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  { files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"], rules: a11yRules },
  {
    rules: {
      "max-lines": [
        "error",
        { max: 300, skipBlankLines: true, skipComments: true },
      ],
      "max-lines-per-function": [
        "error",
        { max: 50, skipBlankLines: true, skipComments: true },
      ],
    },
  },
  {
    // Pure folders. The wrappers of the environment and of the database are
    // the only places in lib/ allowed to read `process`.
    files: ["lib/**/*.ts"],
    ignores: ["**/*.test.*", "lib/config/**", "lib/db/**", "lib/auth/**"],
    rules: {
      "no-restricted-globals": ["error", "process"],
      "no-restricted-imports": ["error", "node:process", "process"],
    },
  },
  {
    files: ["**/*.test.*", "**/*.spec.*"],
    rules: { "max-lines-per-function": "off" },
  },
  prettier,
];

export default config;
