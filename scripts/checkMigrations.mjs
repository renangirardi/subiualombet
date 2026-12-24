// Usage: node scripts/checkMigrations.mjs <base-ref>
// Data Guild: a schema change ships with its migration in the same PR.
import { execFileSync } from "node:child_process";

const base = process.argv[2];
const changed = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], {
  encoding: "utf8",
}).split("\n");

const schemaChanged = changed.includes("prisma/schema.prisma");
const hasMigration = changed.some((path) =>
  path.startsWith("prisma/migrations/"),
);

if (schemaChanged && !hasMigration) {
  console.error("prisma/schema.prisma changed without a migration.");
  process.exit(1);
}
