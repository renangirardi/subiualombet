import { describe, expect, it } from "vitest";
import { messages } from "./messages";

const names = (count: number) =>
  Array.from({ length: count }, (_, index) => `n${index + 1}`);

describe("messages.names", () => {
  const text = messages.names;

  it("counts the names added and listed", () => {
    expect([text.added(0), text.added(1), text.added(1000)]).toEqual([
      "Nenhum nome novo.",
      "1 nome cadastrado.",
      "1.000 nomes cadastrados.",
    ]);
    expect([text.listHeading(1), text.listHeading(312)]).toEqual([
      "1 nome cadastrado",
      "312 nomes cadastrados",
    ]);
  });

  it("spells out at most 20 repeated names", () => {
    expect(text.repeated(["Ana Teste"])).toBe(
      "1 já estava na lista: Ana Teste.",
    );
    expect(text.repeated(names(25))).toBe(
      `25 já estavam na lista: ${names(20).join(", ")} e mais 5.`,
    );
  });
});
