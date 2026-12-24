import { describe, expect, it } from "vitest";
import {
  findPortuguese,
  findSchemaProblems,
  findStyleLiterals,
  isValidBranchName,
  needsTest,
} from "./rules.mjs";

describe("findStyleLiterals", () => {
  it.each(["color: #fff;", "margin: 8px;", "fontSize: 14", "rgb(0 0 0)"])(
    "flags %s",
    (line) => expect(findStyleLiterals(line)).toEqual([1]),
  );

  it("accepts token variables and zero", () => {
    const css = "margin: 0;\npadding: var(--spacing-md);\nwidth: 100%;";
    expect(findStyleLiterals(css)).toEqual([]);
  });
});

describe("findPortuguese", () => {
  it("flags Portuguese and accepts English", () => {
    expect(findPortuguese('a\n"Não é a sua vez"')).toEqual([2]);
    expect(findPortuguese('"Not your turn"')).toEqual([]);
  });
});

describe("needsTest", () => {
  it("is true for state or handlers only", () => {
    expect(needsTest("const [a] = useState(0);")).toBe(true);
    expect(needsTest("<button onClick={save}>")).toBe(true);
    expect(needsTest("<h1>{title}</h1>")).toBe(false);
  });
});

describe("findSchemaProblems", () => {
  const good = `model Pick {
  id        String   @id @default(uuid()) @db.Uuid
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  @@map("picks")
}`;

  it("accepts a model that follows the conventions", () => {
    expect(findSchemaProblems(good)).toEqual([]);
  });

  it("names what is missing", () => {
    const bad = "model Pick {\n  id Int @id\n  seasonId Int\n}";
    expect(findSchemaProblems(bad)).toHaveLength(5);
  });
});

describe("isValidBranchName", () => {
  it("follows type/short-kebab-description", () => {
    expect(isValidBranchName("feat/draft-order")).toBe(true);
    expect(isValidBranchName("Feature/x")).toBe(false);
  });
});
