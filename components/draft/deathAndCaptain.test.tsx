// Edge case of docs/features/death-record.md, "A captain's choice still on its
// way", and the reverse: one request at a time.
import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  action as choose,
  chooseButton,
  holdAction,
  setUpHeldAction,
} from "@/testing/captainRoom.harness";
import {
  button,
  dead,
  dialog,
  drawLists,
  hold,
  press,
  record,
  recordButton,
  recordCall,
  removeCall,
  undoButton,
  withDeaths,
  setUpDeathRoom,
} from "@/testing/deathRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";

setUpFakeDialog();
setUpDeathRoom();
setUpHeldAction();

/** Draws the lists, sends what `ask` asks and leaves its dialog unanswered. */
async function leftBehind(ask: () => Promise<void>) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-07-28T15:00:00Z"));
  drawLists(withDeaths({ deaths: dead(8) }), { choose });
  await ask();
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  await press(button("Voltar"));
}

async function expectUnavailable(elements: HTMLElement[]) {
  for (const each of elements) {
    expect(each.getAttribute("aria-disabled")).toBe("true");
    await press(each);
    expect(dialog()).toBeNull();
  }
}

describe("death-record edge case: one request on its way at a time", () => {
  it("lets no record or undo start while a captain's choice is on its way", async () => {
    let answer!: ReturnType<typeof holdAction>;
    await leftBehind(async () => {
      answer = holdAction();
      await press(chooseButton("Famoso 1"));
      await press(button("Confirmar capitão"));
    });
    await expectUnavailable([recordButton(), undoButton("Famoso 8")]);
    expect(recordCall).not.toHaveBeenCalled();
    expect(removeCall).not.toHaveBeenCalled();
    await answer(null);
    expect(recordButton().getAttribute("aria-disabled")).toBe("false");
  });

  it("lets no captain be chosen while a record is on its way", async () => {
    let answer!: ReturnType<typeof hold>;
    await leftBehind(async () => {
      answer = hold(recordCall);
      await record(2);
    });
    await expectUnavailable([chooseButton("Famoso 1")]);
    expect(choose).not.toHaveBeenCalled();
    await answer(null);
    expect(chooseButton("Famoso 1").getAttribute("aria-disabled")).toBe(
      "false",
    );
  });
});
