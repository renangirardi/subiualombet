// Criterion 6 of docs/features/unlisted-death.md: the automated accessibility
// tests, on the section empty and filled, both dialogs and every message.
import { describe, expect, it, vi } from "vitest";
import { NEWER } from "@/testing/captainRoom.harness";
import {
  alerts,
  button,
  dialog,
  press,
  undo,
  undoButton,
} from "@/testing/deathRoom.harness";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  add,
  addButton,
  addCall,
  drawSection,
  dropCall,
  holdUnlisted,
  setUpUnlistedRoom,
  TIM,
  withUnlisted,
} from "@/testing/unlistedRoom.harness";

setUpFakeDialog();
setUpUnlistedRoom();

const check = () => expectNoA11yViolations(document.body.firstElementChild!);
// axe needs real timers.
const real = () => vi.useRealTimers();
const filled = () => withUnlisted({ unlisted: [TIM] });

describe("unlisted-death criterion 6: automated accessibility", () => {
  it.each([
    ["empty", withUnlisted()],
    [
      "filled, with an 80-character name",
      withUnlisted({ unlisted: [{ ...TIM, name: "a".repeat(80) }] }),
    ],
  ])("passes on the section %s", async (_, view) => {
    drawSection(view);
    real();
    await check();
  });

  it("passes on the dialog that records, with each kind of message", async () => {
    drawSection();
    await press(addButton());
    await check();
    await press(button("Registrar"));
    await check();
    for (const problem of ["on_list", "failed"] as const) {
      await press(button("Voltar"));
      addCall.mockResolvedValueOnce({ problem });
      await add();
      expect(alerts()).toHaveLength(1);
      await check();
    }
  });

  it("passes on the question before an undo and on its messages", async () => {
    drawSection(filled());
    await press(undoButton("Tim Maia"));
    await check();
    for (const problem of ["failed", "changed"] as const) {
      if (!dialog()) await press(undoButton("Tim Maia"));
      dropCall.mockResolvedValueOnce({ problem });
      await press(button("Sim, desfazer"));
      expect(alerts()).toHaveLength(1);
      await check();
    }
  });

  it.each([
    ["recorded", null],
    ["already recorded", "already_recorded"],
  ] as const)("passes on the message %s", async (_, problem) => {
    drawSection(filled());
    addCall.mockResolvedValueOnce({ problem });
    await add();
    real();
    await check();
  });

  it("passes on the message of an undo done", async () => {
    drawSection(filled());
    dropCall.mockResolvedValueOnce({ problem: null });
    await undo("Tim Maia");
    real();
    await check();
  });

  it("passes on the message of an undone draft", async () => {
    const { page } = drawSection();
    const answer = holdUnlisted(addCall);
    await add();
    await answer("undone", () => page(withUnlisted({ startedAt: NEWER })));
    real();
    await check();
  });
});
