// @vitest-environment node
// Criterion 5 of docs/features/friend-avatar.md: one component shows a friend's
// picture. Reads the sources; nothing is run or written.
import { readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// What FriendAvatar is made of.
const INNER = [
  "components/art/FriendPhoto",
  "components/art/FriendSubstitute",
  "components/art/GhostFace",
  "components/art/FriendAvatar.module.css",
  "lib/friends/friendInitials",
];
const IMAGE_TAGS = ["img", "image", "Image"];

function target(from: string, specifier: string): string {
  const path = specifier.startsWith("@/")
    ? specifier.slice(2)
    : posix.join(posix.dirname(from), specifier);
  return path.replace(/\.tsx?$/, "");
}

/**
 * How a file gets round FriendAvatar: by reaching one of its parts, or by
 * drawing an image whose address is not a file imported by that same module.
 */
function bypasses(path: string, source: string): string[] {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  const imported = new Set<string>();
  const found: string[] = [];
  const reach = (node: ts.Node | undefined) => {
    if (node && ts.isStringLiteral(node)) {
      const to = target(path, node.text);
      if (INNER.includes(to)) found.push(`imports ${to}`);
    }
  };
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) {
      reach(node.moduleSpecifier);
      const name = node.importClause?.name;
      if (name) imported.add(name.text);
    } else if (ts.isExportDeclaration(node)) {
      reach(node.moduleSpecifier);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword
    ) {
      reach(node.arguments[0]);
    } else if (
      (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
      IMAGE_TAGS.includes(node.tagName.getText())
    ) {
      const src = node.attributes.properties.find(
        (each): each is ts.JsxAttribute =>
          ts.isJsxAttribute(each) && each.name.getText() === "src",
      )?.initializer;
      const value = src && ts.isJsxExpression(src) ? src.expression : undefined;
      if (!value || !imported.has(value.getText())) {
        found.push(`draws <${node.tagName.getText()}>`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

/** The app's own modules outside components/art/. */
function outside(): string[] {
  return ["app", "components", "hooks", "lib"].flatMap((folder) => {
    let names: string[];
    try {
      names = readdirSync(folder, { recursive: true }) as string[];
    } catch {
      return []; // `hooks/` does not exist yet.
    }
    return names
      .map((name) => join(folder, name).replaceAll("\\", "/"))
      .filter(
        (path) =>
          /\.tsx?$/.test(path) &&
          !/\.test\.tsx?$/.test(path) &&
          !path.startsWith("components/art/") &&
          !path.startsWith("lib/db/generated/") &&
          path !== "lib/friends/friendInitials.ts",
      );
  });
}

describe("friend-avatar criterion 5: only through FriendAvatar", () => {
  it("no module outside components/art/ goes round it", () => {
    const paths = outside();
    expect(paths).toContain("components/auth/SignedInView.tsx");
    const found = paths.flatMap((path) =>
      bypasses(path, readFileSync(path, "utf8")).map((how) => `${path} ${how}`),
    );
    expect(found).toEqual([]);
  });

  it.each([
    [
      "the photo, by alias",
      `import { FriendPhoto } from "@/components/art/FriendPhoto";`,
    ],
    [
      "the substitute, by a relative path",
      `export { FriendSubstitute } from "../art/FriendSubstitute";`,
    ],
    ["the ghost, lazily", `export const g = () => import("../art/GhostFace");`],
    [
      "the circle's stylesheet",
      `import styles from "@/components/art/FriendAvatar.module.css";`,
    ],
    ["an img of its own", `export const a = (u: string) => <img src={u} />;`],
    [
      "next/image with a friend's address",
      `import Image from "next/image";\nexport const a = (f: { imageUrl: string }) => <Image src={f.imageUrl} alt="" />;`,
    ],
  ])("would catch a view that used %s", (_, source) => {
    expect(bypasses("components/auth/Stray.tsx", source)).not.toEqual([]);
  });

  it("allows FriendAvatar and an imported picture file", () => {
    const source = `
      import Image from "next/image";
      import { FriendAvatar } from "@/components/art/FriendAvatar";
      import googleG from "./googleG.png";
      export const a = <><FriendAvatar /><Image src={googleG} alt="" /></>;`;
    expect(bypasses("components/auth/Fine.tsx", source)).toEqual([]);
  });

  it("takes a position, a name, a photo address and a size, no email and no id", () => {
    const path = "components/art/FriendAvatar.tsx";
    const file = ts.createSourceFile(
      path,
      readFileSync(path, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    const props = file.statements
      .filter(ts.isTypeAliasDeclaration)
      .find((each) => each.name.text === "Props")!;
    const members = (props.type as ts.TypeLiteralNode).members.map((member) =>
      member.name!.getText(),
    );
    expect(members.sort()).toEqual([
      "listPosition",
      "name",
      "photoUrl",
      "size",
    ]);
  });
});
