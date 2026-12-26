import { describe, expect, it } from "vitest";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { findName, findNames, insertNames } from "./names";

const row = (name: string) => ({ name, normalizedName: name.toLowerCase() });

describe.skipIf(!testDatabaseUrl)("famous names", () => {
  useTestDatabase();

  it("saves only the new names and says which", async () => {
    await insertNames([row("Ana Teste")]);
    const taken = await insertNames([row("ANA TESTE"), row("Bia Teste")]);
    expect(taken).toEqual(["bia teste"]);
    expect((await findNames()).sort()).toEqual(["Ana Teste", "Bia Teste"]);
  });

  it("is refused a name over 80 characters, saving none of the sending", async () => {
    const rows = [row("Ana Teste"), row("a".repeat(81))];
    await expect(insertNames(rows)).rejects.toThrow();
    expect(await findNames()).toEqual([]);
  });

  it("gives the registered spelling of a normalized name, or null", async () => {
    await insertNames([{ name: "Zélia Teste", normalizedName: "zelia teste" }]);
    expect(await findName("zelia teste")).toBe("Zélia Teste");
    expect(await findName("zelia")).toBeNull();
    expect(await findName("Zélia Teste")).toBeNull();
  });
});
