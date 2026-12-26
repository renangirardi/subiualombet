// Criterion 6 of docs/features/death-record.md: the message and focus after each
// answer.
import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NEWER } from "@/testing/captainRoom.harness";
import {
  alerts,
  button,
  dateField,
  dead,
  dialog,
  drawLists,
  heading,
  hold,
  personField,
  press,
  queryButton,
  record,
  recordButton,
  recordCall,
  removeCall,
  status,
  undo,
  undoButton,
  withDeaths,
  setUpDeathRoom,
  TEXTS,
} from "@/testing/deathRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";

setUpFakeDialog();
setUpDeathRoom();

const focused = () => document.activeElement;
const itemOf = (name: string) =>
  [...document.querySelectorAll("li li")].find((item) =>
    item.firstElementChild!.textContent!.includes(name),
  )!;
/** What comes right before the only alert. */
const beforeAlert = () =>
  document.querySelector('[role="alert"]')!.previousElementSibling!;

describe("death-record criterion 6: message and focus by answer, to record", () => {
  it("closes on already_recorded, says so below the button and focuses it", async () => {
    const { page } = drawLists();
    const answer = hold(recordCall);
    await record(1);
    await answer("already_recorded", () =>
      page(withDeaths({ deaths: dead(1) })),
    );
    expect(dialog()).toBeNull();
    expect(alerts()).toEqual([TEXTS.alreadyRecorded]);
    // Below the button: only the empty status is between them.
    expect(beforeAlert().getAttribute("role")).toBe("status");
    expect(beforeAlert().previousElementSibling).toBe(recordButton());
    expect(status()).toBe("");
    expect(focused()).toBe(recordButton());
  });

  it("stays on failed, as filled, with the message inside and focus on Registrar", async () => {
    drawLists();
    const answer = hold(recordCall);
    await record(8, "2027-03-02");
    await answer("failed");
    expect(dialog()).not.toBeNull();
    expect(alerts()).toEqual([TEXTS.recordFailed]);
    expect(dialog()!.textContent).toContain(TEXTS.recordFailed);
    expect(personField().value).toBe("8");
    expect(dateField().value).toBe("2027-03-02");
    expect(focused()).toBe(button("Registrar"));
  });

  it("shows failed for a call that never reaches the server", async () => {
    drawLists();
    recordCall.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await record(1);
    expect(alerts()).toEqual([TEXTS.recordFailed]);
    expect(focused()).toBe(button("Registrar"));
  });

  it("sends again after a failure", async () => {
    const { page } = drawLists();
    recordCall.mockResolvedValueOnce({ problem: "failed" });
    await record(1);
    const answer = hold(recordCall);
    await press(button("Registrar"));
    expect(alerts()).toEqual([]);
    await answer(null, () => page(withDeaths({ deaths: dead(1) })));
    expect(recordCall).toHaveBeenCalledTimes(2);
    expect(status()).toBe("Morte registrada: Famoso 1, 28/07/2027.");
  });

  it("focuses the heading when no button is left, after the last death", async () => {
    const others = Array.from({ length: 19 }, (_, index) => index + 2);
    const { page } = drawLists(withDeaths({ deaths: dead(...others) }));
    const answer = hold(recordCall);
    await record(1);
    await answer(null, () => page(withDeaths({ deaths: dead(1, ...others) })));
    expect(queryButton("Registrar morte")).toBeNull();
    expect(focused()).toBe(heading());
  });
});

describe("death-record criterion 6: message and focus by answer, to undo", () => {
  const marked = () => withDeaths({ deaths: dead(1, 8) });

  it.each([
    [
      "changed",
      TEXTS.changed,
      withDeaths({ deaths: [{ number: 1, date: "2027-07-27" }] }),
    ],
    ["failed", TEXTS.undoFailed, marked()],
  ] as const)(
    "closes on %s, says so by the name and focuses its Desfazer",
    async (problem, message, after) => {
      const { page } = drawLists(marked());
      const answer = hold(removeCall);
      await undo("Famoso 1");
      await answer(problem, () => page(after));
      expect(dialog()).toBeNull();
      expect(alerts()).toEqual([message]);
      expect(itemOf("Famoso 1").textContent).toContain(message);
      expect(beforeAlert()).toBe(undoButton("Famoso 1"));
      expect(focused()).toBe(undoButton("Famoso 1"));
    },
  );

  it("shows failed for a call that never reaches the server", async () => {
    drawLists(marked());
    removeCall.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await undo("Famoso 1");
    expect(alerts()).toEqual([TEXTS.undoFailed]);
    expect(focused()).toBe(undoButton("Famoso 1"));
  });

  it("focuses the heading when the Desfazer it should get is gone", async () => {
    const { page } = drawLists(marked());
    const answer = hold(removeCall);
    await undo("Famoso 1");
    await answer("changed", () => page(withDeaths()));
    expect(focused()).toBe(heading());
  });
});

describe.each([
  ["record", recordCall, () => record(1)],
  ["undo", removeCall, () => undo("Famoso 8")],
] as const)("death-record criterion 6: undone, to %s", (_, action, ask) => {
  async function answeredUndone() {
    const { page } = drawLists(withDeaths({ deaths: dead(8) }));
    const answer = hold(action);
    await ask();
    return (next: Parameters<typeof page>[0]) =>
      answer("undone", () => page(next));
  }

  it("closes, says so right below the heading of a newer draft and focuses it", async () => {
    const answer = await answeredUndone();
    await answer(withDeaths({ startedAt: NEWER }));
    expect(dialog()).toBeNull();
    expect(alerts()).toEqual([TEXTS.undone]);
    expect(heading().nextElementSibling!.textContent).toBe(TEXTS.undone);
    expect(focused()).toBe(heading());
  });

  it("says nothing when the year has no draft now", async () => {
    const answer = await answeredUndone();
    await answer({ kind: "no_draft", year: 2027 });
    expect(dialog()).toBeNull();
    expect(alerts()).toEqual([]);
    expect(focused()).toBe(heading());
  });
});

describe("death-record criterion 6: a message goes when a button is pressed", () => {
  async function failedUndo() {
    drawLists(withDeaths({ deaths: dead(1, 8) }));
    removeCall.mockResolvedValueOnce({ problem: "failed" });
    await undo("Famoso 1");
    expect(alerts()).toEqual([TEXTS.undoFailed]);
  }

  it.each([
    ["Registrar morte", () => press(recordButton())],
    ["another Desfazer", () => press(undoButton("Famoso 8"))],
  ])("goes on %s", async (_, pressIt) => {
    await failedUndo();
    await pressIt();
    expect(alerts()).toEqual([]);
    await press(button("Voltar"));
    expect(alerts()).toEqual([]);
    expect(status()).toBe("");
  });
});

describe("death-record criterion 6: what a closed record dialog leaves", () => {
  it("forgets an old failure when the dialog is opened again", async () => {
    drawLists();
    recordCall.mockResolvedValueOnce({ problem: "failed" });
    await record(1);
    expect(alerts()).toEqual([TEXTS.recordFailed]);
    await press(button("Voltar"));
    await press(recordButton());
    expect(dialog()).not.toBeNull();
    expect(alerts()).toEqual([]);
  });

  // The browser may close the dialog itself as the answer is being taken in,
  // before the page is drawn again. Inside one `act`, nothing is drawn yet.
  it("keeps focus on the outcome when a late close event follows the answer", async () => {
    drawLists();
    let answer!: (result: { problem: "undone" }) => void;
    recordCall.mockReturnValueOnce(new Promise((done) => (answer = done)));
    await record(1);
    const box = dialog()!;
    await act(async () => {
      answer({ problem: "undone" });
      await new Promise((taken) => setTimeout(taken));
      expect(box.isConnected).toBe(true);
      box.removeAttribute("open");
      box.dispatchEvent(new Event("close"));
    });
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(heading());
  });
});
