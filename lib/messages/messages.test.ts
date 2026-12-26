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

describe("messages.pick.list", () => {
  const text = messages.pick.list;

  it("counts the names with no search and those found, 1.000 written so", () => {
    expect([text.total(1), text.total(312), text.total(1000)]).toEqual([
      "1 nome",
      "312 nomes",
      "1.000 nomes",
    ]);
    expect([0, 1, 3, 1000].map(text.found)).toEqual([
      "Nenhum nome encontrado.",
      "1 nome encontrado.",
      "3 nomes encontrados.",
      "1.000 nomes encontrados.",
    ]);
  });
});
