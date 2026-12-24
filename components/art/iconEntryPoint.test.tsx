// @vitest-environment node
// Criterion 4 of docs/features/icon-set.md: one entry point to the icon set.
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import ts from "typescript";
import { beforeAll, describe, expect, it, vi } from "vitest";

// Each run of the dependency rule or of the type checker takes seconds.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
// A hung run is stopped before the test or hook around it times out, so that
// the failure says why. Each of them makes one run.
const RUN_LIMIT = 45_000;

const WRAPPER = "components/art/Icon.tsx";
const parse = (path: string) =>
  ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );

/**
 * Runs the project's own `lint:deps`, with its own rules, on a made-up tree
 * outside the repository.
 */
function lintDeps(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "icon-rule-"));
  try {
    for (const name of [
      "package.json",
      "tsconfig.json",
      ".dependency-cruiser.cjs",
    ]) {
      copyFileSync(name, join(root, name));
    }
    symlinkSync(
      resolve("node_modules"),
      join(root, "node_modules"),
      "junction",
    );
    for (const [path, source] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), source);
    }
    // A constant command; a shell is needed to find npm on Windows.
    const run = spawnSync("npm run lint:deps", {
      cwd: root,
      encoding: "utf8",
      shell: true,
      timeout: RUN_LIMIT,
      env: { ...process.env, FORCE_COLOR: "0" },
    });
    const output = [run.error, run.stdout, run.stderr]
      .filter(Boolean)
      .join("\n");
    const refused = [
      ...output.matchAll(/icons-only-through-the-wrapper: (\S+) /g),
    ].map((match) => match[1]);
    return { status: run.status, refused, output };
  } finally {
    // The link first, so that nothing is ever removed through it.
    try {
      unlinkSync(join(root, "node_modules"));
    } catch {
      // It was never made.
    }
    rmSync(root, { recursive: true, force: true });
  }
}

const USE = `import { LogOut } from "lucide-react";\nexport const icon = LogOut;\n`;

describe("icon-set criterion 4: lint:deps allows only the wrapper to import the set", () => {
  const strays = [
    ["a view", "components/auth/Stray.tsx", USE],
    ["a neighbour of the wrapper", "components/art/Stray.tsx", USE],
    ["another file named Icon.tsx", "components/draft/Icon.tsx", USE],
    ["a page", "app/stray.tsx", `export { LogOut } from "lucide-react";\n`],
    [
      "a type-only import",
      "lib/stray.ts",
      `import type { LucideIcon } from "lucide-react";\nexport type I = LucideIcon;\n`,
    ],
    [
      "a lazy import",
      "hooks/stray.ts",
      `export const load = () => import("lucide-react");\n`,
    ],
    [
      "one icon's own path",
      "testing/stray.ts",
      `export { default } from "lucide-react/icons/crown";\n`,
    ],
    ["a script", "scripts/stray.mjs", USE],
    ["a .jsx file", "components/auth/Stray.jsx", USE],
    ["a file at the root", "instrumentation.ts", USE],
  ] as const;
  let run: ReturnType<typeof lintDeps>;
  beforeAll(() => {
    run = lintDeps({
      [WRAPPER]: USE,
      ...Object.fromEntries(strays.map(([, path, source]) => [path, source])),
    });
  });

  it.each(strays)("refuses %s", (_, path) => {
    expect(run.status, run.output).not.toBe(0);
    expect(run.refused, run.output).toContain(path);
  });

  it("does not refuse the wrapper", () => {
    expect(run.refused, run.output).not.toContain(WRAPPER);
  });

  it("passes when only the wrapper imports the set", () => {
    const clean = lintDeps({ [WRAPPER]: USE });
    expect(clean.status, clean.output).toBe(0);
  });
});

describe("icon-set criterion 4: the list of names", () => {
  // Held in memory only: no probe file is ever written.
  const probe = resolve("components/art/iconNameProbe.tsx");
  const cases = [
    `<Icon name="signOut" />`,
    `<Icon name="crown" />`,
    `<Icon name="LogOut" />`,
    `<Icon name="" />`,
    `<Icon />`,
  ];
  const source = [
    `import { Icon } from "./Icon";`,
    ...cases.map((jsx, index) => `export const case${index} = ${jsx};`),
  ].join("\n");
  let refusedLines: number[];
  let listed: string[];

  beforeAll(() => {
    const { config } = ts.readConfigFile("tsconfig.json", ts.sys.readFile);
    const { options } = ts.parseJsonConfigFileContent(
      { ...config, include: [], files: [WRAPPER] },
      ts.sys,
      process.cwd(),
    );
    const host = ts.createCompilerHost({ ...options, incremental: false });
    const { fileExists, readFile } = host;
    host.fileExists = (path) => path === probe || fileExists(path);
    host.readFile = (path) => (path === probe ? source : readFile(path));
    const program = ts.createProgram(
      [probe, resolve(WRAPPER)],
      { ...options, incremental: false },
      host,
    );
    const file = program.getSourceFile(probe)!;
    refusedLines = program
      .getSemanticDiagnostics(file)
      .map((each) => file.getLineAndCharacterOfPosition(each.start!).line);

    const checker = program.getTypeChecker();
    const wrapper = program.getSourceFile(resolve(WRAPPER))!;
    const alias = wrapper.statements
      .filter(ts.isTypeAliasDeclaration)
      .find((each) => each.name.text === "IconName")!;
    const type = checker.getTypeAtLocation(alias.name);
    listed = (type.isUnion() ? type.types : [type]).map(
      (each) => (each as ts.StringLiteralType).value,
    );
  });

  it("the type check accepts a listed name", () => {
    expect(refusedLines).not.toContain(1);
  });

  it.each(cases.map((jsx, index) => [jsx, index + 1] as const).slice(1))(
    "the type check refuses %s",
    (_, line) => {
      expect(refusedLines).toContain(line);
    },
  );

  it("every listed name is used by the app", () => {
    const used = new Set<string>();
    const visit = (node: ts.Node) => {
      if (
        (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
        node.tagName.getText() === "Icon"
      ) {
        for (const each of node.attributes.properties) {
          if (
            ts.isJsxAttribute(each) &&
            each.name.getText() === "name" &&
            each.initializer &&
            ts.isStringLiteral(each.initializer)
          ) {
            used.add(each.initializer.text);
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    for (const folder of ["app", "components"]) {
      for (const path of readdirSync(folder, { recursive: true }) as string[]) {
        if (path.endsWith(".tsx") && !path.endsWith(".test.tsx")) {
          visit(parse(join(folder, path)));
        }
      }
    }
    expect(listed).toContain("signOut");
    expect(listed.filter((name) => !used.has(name))).toEqual([]);
  });
});

describe("icon-set: what reaches the browser", () => {
  // A proxy for criterion 6's size limit, which is measured by hand.
  it("the wrapper imports single icons, never the whole set", () => {
    const imports = parse(WRAPPER)
      .statements.filter(ts.isImportDeclaration)
      .filter((each) => each.moduleSpecifier.getText().includes("lucide"));
    expect(imports.length).toBeGreaterThan(0);
    for (const each of imports) {
      const bindings = each.importClause?.namedBindings;
      expect(bindings && ts.isNamedImports(bindings)).toBe(true);
      const names = (bindings as ts.NamedImports).elements.map(
        (element) => (element.propertyName ?? element.name).text,
      );
      expect(names).not.toContain("icons");
      expect(each.moduleSpecifier.getText()).not.toContain("dynamic");
    }
  });
});
