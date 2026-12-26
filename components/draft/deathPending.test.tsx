// Criterion 6 of docs/features/death-record.md: a request on its way.
import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  alerts,
  button,
  dead,
  dialog,
  drawLists,
  escape,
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

const focused = () => document.activeElement;
const TEXTS = {
  alreadyRecorded:
    "Esta morte já estava registrada com outra data. Confira na lista.",
  changed: "Este registro já tinha mudado. Confira a data antes de desfazer.",
  undone: "O draft que você viu foi desfeito. Este é de um novo sorteio.",
  recordFailed: "Não foi possível registrar a morte. Tente novamente.",
  undoFailed: "Não foi possível desfazer o registro. Tente novamente.",
};

/** A request on its way from each of the two dialogs. */
const REQUESTS = [
  ["record", recordCall, () => record(1), "Registrar"],
  ["undo", removeCall, () => undo("Famoso 8"), "Sim, desfazer"],
] as const;

describe.each(REQUESTS)(
  "death-record criterion 6: a request to %s on its way",
  (_, action, ask, confirm) => {
    const unavailable = (element: HTMLElement) =>
      element.getAttribute("aria-disabled");
    const marked = () => withDeaths({ deaths: dead(8, 9) });

    async function sent() {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2027-07-28T15:00:00Z"));
      const drawn = drawLists(marked());
      const answer = hold(action);
      await ask();
      return { ...drawn, answer };
    }

    it("is sent once, however often it is confirmed", async () => {
      await sent();
      await press(button(confirm));
      await press(button(confirm));
      expect(action).toHaveBeenCalledTimes(1);
      expect(unavailable(button(confirm))).toBe("true");
    });

    it("holds the dialog for 10 seconds", async () => {
      await sent();
      await act(() => vi.advanceTimersByTimeAsync(9999));
      await escape();
      await press(button("Voltar"));
      expect(dialog()).not.toBeNull();
      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(unavailable(button("Voltar"))).toBe("false");
      await press(button("Voltar"));
      expect(dialog()).toBeNull();
    });

    /** The dialog left after 10 seconds, with no answer yet. */
    async function leftBehind() {
      const drawn = await sent();
      await act(() => vi.advanceTimersByTimeAsync(10_000));
      await press(button("Voltar"));
      return drawn;
    }

    it("lets neither Registrar morte nor a Desfazer do anything until the answer", async () => {
      await leftBehind();
      for (const each of [recordButton(), undoButton("Famoso 9")]) {
        expect(unavailable(each)).toBe("true");
        await press(each);
        expect(dialog()).toBeNull();
      }
      expect(recordCall.mock.calls.length + removeCall.mock.calls.length).toBe(
        1,
      );
    });

    it("leaves focus where the friend moved it", async () => {
      const { answer } = await leftBehind();
      undoButton("Famoso 9").focus();
      await answer("failed");
      expect(focused()).toBe(undoButton("Famoso 9"));
      expect(alerts()).toHaveLength(1);
    });
  },
);

describe("death-record edge case: the dialog closed before the answer", () => {
  it.each([
    ["record", recordCall, TEXTS.recordFailed],
    ["undo", removeCall, TEXTS.undoFailed],
  ] as const)(
    "shows a late failure to %s on the page and restores lost focus",
    async (kind, action, message) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2027-07-28T15:00:00Z"));
      drawLists(withDeaths({ deaths: dead(8) }));
      const answer = hold(action);
      await (kind === "record" ? record(1) : undo("Famoso 8"));
      await act(() => vi.advanceTimersByTimeAsync(10_000));
      await press(button("Voltar"));
      (focused() as HTMLElement).blur();
      await answer("failed");
      expect(alerts()).toEqual([message]);
      expect(focused()).toBe(
        kind === "record" ? recordButton() : undoButton("Famoso 8"),
      );
    },
  );
});
