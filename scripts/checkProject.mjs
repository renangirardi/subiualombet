import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  findPortuguese,
  findSchemaProblems,
  findStyleLiterals,
  needsTest,
} from "./rules.mjs";

function listFiles(folder) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name).replaceAll("\\", "/");
    if (path === "lib/db/generated") return [];
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

const read = (path) => readFileSync(path, "utf8");
const isSource = (path) =>
  /\.(tsx?|mjs|css)$/.test(path) && !/\.test\./.test(path);
const sources = (...folders) => folders.flatMap(listFiles).filter(isSource);

function styleProblems() {
  const files = sources("app", "components");
  if (existsSync("styles/controls.ts")) files.push("styles/controls.ts");
  return files.flatMap((path) =>
    findStyleLiterals(read(path)).map(
      (line) => `${path}:${line} style literal outside styles/tokens.ts`,
    ),
  );
}

function languageProblems() {
  return sources("app", "components", "hooks", "lib", "styles")
    .filter((path) => !path.startsWith("lib/messages/"))
    .flatMap((path) =>
      findPortuguese(read(path)).map(
        (line) => `${path}:${line} Portuguese outside lib/messages/`,
      ),
    );
}

function testProblems() {
  return sources("app", "components")
    .filter((path) => path.endsWith(".tsx") && needsTest(read(path)))
    .filter((path) => !existsSync(path.replace(/\.tsx$/, ".test.tsx")))
    .map((path) => `${path} has state or handlers but no test file`);
}

const problems = [
  ...styleProblems(),
  ...languageProblems(),
  ...testProblems(),
  ...findSchemaProblems(read("prisma/schema.prisma")),
  ...["docs/accessibility.md", "docs/codemap.md"]
    .filter((path) => !existsSync(path))
    .map((path) => `${path} is missing`),
];

for (const problem of problems) console.error(problem);
console.log(`lint:project: ${problems.length} problem(s)`);
process.exit(problems.length ? 1 : 0);
