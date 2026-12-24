// Runs every blocking CI command that works on a developer machine. Keep it in
// step with .github/workflows/ci.yml. gitleaks runs in CI only.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const { cliVersion } = JSON.parse(readFileSync(".guildhall-lock.json", "utf8"));
if (!/^\d+\.\d+\.\d+$/.test(cliVersion)) {
  throw new Error("Unexpected cliVersion in .guildhall-lock.json");
}

const commands = [
  "npm run lint",
  "npm run lint:deps",
  "npm run lint:project",
  `npx --yes github:renangirardi/guildhall#v${cliVersion} check .`,
  "npm run format:check",
  "npm run typecheck",
  "npm run test:coverage",
  "npm audit --audit-level=high",
  "npm run build",
  "npm run check:published",
];

// Constant commands only; a shell is needed to find npm on Windows.
const results = commands.map((command) => {
  console.log(`\n> ${command}`);
  const { status } = spawnSync(command, { stdio: "inherit", shell: true });
  return { command, status };
});

console.log("\nCI checks (exit status)");
for (const { command, status } of results) console.log(`${status}  ${command}`);
process.exit(results.some(({ status }) => status !== 0) ? 1 : 0);
