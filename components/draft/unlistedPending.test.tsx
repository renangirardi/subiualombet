// Criterion 6 of docs/features/unlisted-death.md: one request at a time across the
// captain's choice and the two kinds of death.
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
  escape,
  hold,
  press,
  record,
  recordButton,
  recordCall,
  removeCall,
  undo,
  undoButton,
} from "@/testing/deathRoom.harness";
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
setUpHeldAction();

const SENT = () => [choose, recordCall, removeCall, addCall, dropCall];
const calls = () =>
  SENT().reduce((total, each) => total + each.mock.calls.length, 0);

/** Every button that opens one of the requests. */
const all = () => [
  chooseButton("Famoso 1"),
  recordButton(),
  undoButton("Famoso 8"),
  addButton(),
  undoButton("Tim Maia"),
];

async function draw() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-07-28T15:00:00Z"));
  drawSection(withUnlisted({ deaths: dead(8), unlisted: [TIM] }), { choose });
}

const REQUESTS = [
  [
    "captain's choice",
    async () => {
      const answer = holdAction();
      await press(chooseButton("Famoso 1"));
      await press(button("Confirmar capitão"));
      return () => answer(null);
    },
  ],
  [
    "record of a listed death",
    async () => {
      const answer = hold(recordCall);
      await record(2);
      return () => answer(null);
    },
  ],
  [
    "undo of a listed death",
    async () => {
      const answer = hold(removeCall);
      await undo("Famoso 8");
      return () => answer(null);
    },
  ],
  [
    "record of another person",
    async () => {
      const answer = holdUnlisted(addCall);
      await add("Jô Soares");
      return () => answer(null);
    },
  ],
  [
    "undo of another person",
    async () => {
      const answer = holdUnlisted(dropCall);
      await undo("Tim Maia");
      return () => answer(null);
    },
  ],
] as const;

describe.each(REQUESTS)(
  "unlisted-death criterion 6: a %s on its way",
  (_, send) => {
    it("lets no button do anything until the answer, then lets all again", async () => {
      await draw();
      const answer = await send();
      // The dialog may be left after 10 seconds, with no answer yet.
      await act(() => vi.advanceTimersByTimeAsync(10_000));
      await press(button("Voltar"));
      for (const each of all()) {
        expect(each.getAttribute("aria-disabled")).toBe("true");
        await press(each);
        expect(dialog()).toBeNull();
      }
      expect(calls()).toBe(1);
      await answer();
      for (const each of all()) {
        expect(each.getAttribute("aria-disabled")).toBe("false");
      }
    });
  },
);

describe.each([
  ["record", addCall, () => add(), "Registrar"],
  ["undo", dropCall, () => undo("Tim Maia"), "Sim, desfazer"],
] as const)(
  "unlisted-death criterion 6: the dialog of a %s on its way",
  (_, action, ask, confirm) => {
    it("sends once, and holds for 10 seconds", async () => {
      await draw();
      holdUnlisted(action);
      await ask();
      await press(button(confirm));
      await press(button(confirm));
      expect(action).toHaveBeenCalledTimes(1);
      expect(button(confirm).getAttribute("aria-disabled")).toBe("true");
      await act(() => vi.advanceTimersByTimeAsync(9999));
      await escape();
      await press(button("Voltar"));
      expect(dialog()).not.toBeNull();
      await act(() => vi.advanceTimersByTimeAsync(1));
      await press(button("Voltar"));
      expect(dialog()).toBeNull();
    });
  },
);
