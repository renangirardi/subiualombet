// Criterion 6 of docs/features/correction-from-list.md: the automated
// accessibility checks, and typed markup shown as text.
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { messages } from "@/lib/messages/messages";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  boardOf,
  button,
  correctAction,
  drawLive,
  holdAction,
  newName,
  openCorrection,
  press,
  search,
  setUpFakeRoute,
  tick,
} from "@/testing/liveDraft.harness";
import { register } from "@/testing/pickList.harness";

setUpFakeDialog();
setUpFakeRoute();

/** The list of pick 1, "Pele", with "Zico" as another friend's pick. */
async function list(...registered: string[]) {
  register("Pele", "Zico", ...registered);
  const view = drawLive(boardOf({ picks: ["Pele", "Zico"] }));
  await openCorrection("Pele");
  return view;
}

/** axe needs the real clock. */
async function check(container: Element) {
  await tick(0);
  vi.useRealTimers();
  await expectNoA11yViolations(container);
}

describe("correction-from-list criterion 6: private and usable", () => {
  it("has no violation on the list with each mark", async () => {
    const { container } = await list();
    search("");
    expect(button("Pele Nome salvo")).toBeDefined();
    expect(button("Zico Já escolhido")).toBeDefined();
    await check(container);
  });

  it.each([
    ["after the names found", "Pelé", ["Pele Junior"]],
    ["above, with no other name", "PELE", []],
  ])(
    "has no violation with the button to use a spelling %s",
    async (_, text, more) => {
      const { container } = await list(...more);
      search(text);
      expect(button(`Usar a grafia “${text}”`)).toBeDefined();
      await check(container);
    },
  );

  it("has no violation on the confirmation before any message", async () => {
    const { container } = await list("Edson");
    search("");
    await press("Edson");
    await check(container);
  });

  it.each(["name_taken", "changed", "not_registered", "failed"] as const)(
    "has no violation on the confirmation with the message of %s",
    async (problem) => {
      const { container } = await list("Edson");
      search("");
      await press("Edson");
      const answer = holdAction(correctAction);
      await press("Salvar correção");
      await answer(problem);
      expect(screen.getByRole("alert").textContent).toBe(
        messages.correction.problems[problem],
      );
      await check(container);
    },
  );

  it("shows markup typed as text in the button to register it", async () => {
    await list();
    search("<b>x</b>");
    expect(button("Cadastrar e escolher “<b>x</b>”")).toBeDefined();
    expect(document.querySelector("dialog b")).toBeNull();
  });

  it("shows markup as text in the list, the button and the confirmation", async () => {
    register("<b>Pelé</b>");
    drawLive(boardOf({ picks: ["<b>Pele</b>"] }));
    await openCorrection("<b>Pele</b>");
    search("<b>Pelé</B>");
    await press("Usar a grafia “<b>Pelé</B>”");
    expect(newName()).toBe("<b>Pelé</B>");
    expect(document.querySelector("dialog b")).toBeNull();
  });
});
