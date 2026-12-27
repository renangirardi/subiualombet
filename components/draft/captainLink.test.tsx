// Criterion 1 of docs/features/captain-choice.md: the draft page's way to the
// captains, with 20 picks only, and also when pick 20 arrives by itself.
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { textOf } from "@/testing/announcement.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  boardOf,
  drawLive,
  setUpFakeRoute,
  TWENTY,
  update,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

const link = () =>
  screen.queryByRole("link", { name: "Listas e capitães de 2027" });
const nineteen = TWENTY.slice(0, 19);

describe("captain-choice criterion 1: the draft page's link", () => {
  it.each([0, 19])("is not there with %i picks", (count) => {
    drawLive(boardOf({ picks: TWENTY.slice(0, count) }));
    expect(link()).toBeNull();
  });

  it.each<[string, number | null]>([
    ["a player", 1],
    ["someone who is not a player", null],
  ])("goes to the year's captains for %s with 20 picks", (_, own) => {
    drawLive(boardOf({ picks: TWENTY, own }));
    expect(link()!.getAttribute("href")).toBe("/seasons/2027");
  });

  it("appears with no reload when an update brings pick 20", async () => {
    drawLive(boardOf({ picks: nineteen }));
    await update(boardOf({ picks: TWENTY }));
    expect(link()!.getAttribute("href")).toBe("/seasons/2027");
    // The news of pick 20 is in the announcement.
    expect(textOf(screen.getByRole("dialog"))).toBe(
      "Bia escolheu: Nome 20O draft terminou: cada um tem seus cinco nomes.Continuar",
    );
  });
});
