// Criterion 6 of docs/features/death-record.md: the automated accessibility
// tests.
import { describe, expect, it, vi } from "vitest";
import { NEWER } from "@/testing/captainRoom.harness";
import {
  alerts,
  button,
  dateField,
  dead,
  dialog,
  drawLists,
  fill,
  hold,
  personField,
  press,
  record,
  recordButton,
  recordCall,
  removeCall,
  undoButton,
  withDeaths,
  setUpDeathRoom,
} from "@/testing/deathRoom.harness";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";

setUpFakeDialog();
setUpDeathRoom();

const TEXTS = {
  alreadyRecorded:
    "Esta morte já estava registrada com outra data. Confira na lista.",
  changed: "Este registro já tinha mudado. Confira a data antes de desfazer.",
  undone: "O draft que você viu foi desfeito. Este é de um novo sorteio.",
  recordFailed: "Não foi possível registrar a morte. Tente novamente.",
  undoFailed: "Não foi possível desfazer o registro. Tente novamente.",
};

describe("death-record criterion 6: automated accessibility", () => {
  const marked = () => withDeaths({ deaths: dead(1, 8), captains: [8] });
  const check = () => expectNoA11yViolations(document.body.firstElementChild!);
  // axe needs real timers.
  const real = () => vi.useRealTimers();

  it("passes on the lists with marks, a captain among the dead", async () => {
    drawLists(marked());
    real();
    await check();
  });

  it("passes on the sentence before the year", async () => {
    drawLists(withDeaths(), { open: false });
    real();
    await check();
  });

  it("passes on the dialog that records, with each kind of message", async () => {
    drawLists(marked());
    await press(recordButton());
    await check();
    await press(button("Registrar"));
    await check();
    fill(personField(), "2");
    fill(dateField(), "");
    await press(button("Registrar"));
    await check();
    recordCall.mockResolvedValueOnce({ problem: "failed" });
    fill(dateField(), "2027-07-01");
    await press(button("Registrar"));
    expect(alerts()).toEqual([TEXTS.recordFailed]);
    real();
    await check();
  });

  it("passes on the question before an undo and on its messages", async () => {
    drawLists(marked());
    await press(undoButton("Famoso 1"));
    await check();
    for (const problem of ["failed", "changed"] as const) {
      if (!dialog()) await press(undoButton("Famoso 1"));
      removeCall.mockResolvedValueOnce({ problem });
      await press(button("Sim, desfazer"));
      expect(alerts()).toHaveLength(1);
      await check();
    }
  });

  it.each([
    ["recorded", null],
    ["already recorded", "already_recorded"],
  ] as const)("passes on the message %s", async (_, problem) => {
    drawLists(marked());
    recordCall.mockResolvedValueOnce({ problem });
    await record(2);
    real();
    await check();
  });

  it("passes on the message of an undone draft", async () => {
    const { page } = drawLists(marked());
    const answer = hold(recordCall);
    await record(2);
    await answer("undone", () => page(withDeaths({ startedAt: NEWER })));
    real();
    await check();
  });
});
