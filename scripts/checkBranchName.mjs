// Usage: node scripts/checkBranchName.mjs [--allow-main]
// The name comes from BRANCH_NAME (CI) or from the current git branch.
import { execFileSync } from "node:child_process";
import { isValidBranchName } from "./rules.mjs";

const name =
  process.env.BRANCH_NAME ??
  execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
    encoding: "utf8",
  }).trim();

const allowMain = process.argv.includes("--allow-main") && name === "main";

if (!allowMain && !isValidBranchName(name)) {
  console.error(
    `Branch "${name}" must match type/short-kebab-description, ` +
      "with type feat, fix, chore, test, docs or refactor.",
  );
  process.exit(1);
}
