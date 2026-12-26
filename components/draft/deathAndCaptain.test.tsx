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
  undo,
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
    each.focus();
    await press(each);
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(each);
  }
}

/** Each of the three requests, held, and what sends it. */
async function heldChoice() {
  const answer = holdAction();
  await press(chooseButton("Famoso 1"));
  await press(button("Confirmar capitão"));
  return answer;
}

async function heldRecord() {
  const answer = hold(recordCall);
  await record(2);
  return answer;
}

async function heldUndo() {
  const answer = hold(removeCall);
  await undo("Famoso 8");
  return answer;
}

const REQUESTS = [
  ["captain's choice", heldChoice],
  ["record", heldRecord],
  ["undo", heldUndo],
] as const;

const EVERY_ANSWER = REQUESTS.flatMap(([name, send]) =>
  ([null, "failed"] as const).map(
    (problem) => [name, String(problem), send, problem] as const,
  ),
);

describe("death-record edge case: one request on its way at a time", () => {
  it("lets no record or undo start while a captain's choice is on its way", async () => {
    let answer!: ReturnType<typeof holdAction>;
    await leftBehind(async () => {
      answer = await heldChoice();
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
      answer = await heldRecord();
    });
    await expectUnavailable([chooseButton("Famoso 1"), undoButton("Famoso 8")]);
    expect(choose).not.toHaveBeenCalled();
    expect(removeCall).not.toHaveBeenCalled();
    await answer(null);
    expect(chooseButton("Famoso 1").getAttribute("aria-disabled")).toBe(
      "false",
    );
  });

  it("lets no captain be chosen and no record start while an undo is on its way", async () => {
    await leftBehind(async () => {
      await heldUndo();
    });
    await expectUnavailable([chooseButton("Famoso 1"), recordButton()]);
    expect(choose).not.toHaveBeenCalled();
    expect(recordCall).not.toHaveBeenCalled();
  });

  it.each(EVERY_ANSWER)(
    "makes all three available again after a %s answered %s, keeping focus",
    async (_, __, send, problem) => {
      let answer!: Awaited<ReturnType<typeof send>>;
      await leftBehind(async () => {
        answer = await send();
      });
      const all = () => [
        chooseButton("Famoso 1"),
        recordButton(),
        undoButton("Famoso 8"),
      ];
      const focused = undoButton("Famoso 8");
      focused.focus();
      await answer(problem);
      expect(document.activeElement).toBe(focused);
      for (const each of all()) {
        expect(each.getAttribute("aria-disabled")).toBe("false");
        await press(each);
        expect(dialog()).not.toBeNull();
        await press(button("Voltar"));
        expect(dialog()).toBeNull();
      }
    },
  );
});
