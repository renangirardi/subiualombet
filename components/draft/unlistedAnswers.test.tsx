// Criterion 6 of docs/features/unlisted-death.md: the message and focus after each
// answer.
import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NEWER } from "@/testing/captainRoom.harness";
import {
  alerts,
  button,
  dateField,
  dead,
  dialog,
  heading,
  press,
  status,
  undo,
  undoButton,
  TEXTS,
} from "@/testing/deathRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  add,
  addButton,
  addCall,
  drawSection,
  dropCall,
  holdUnlisted,
  JO,
  nameInput,
  section,
  sectionStatus,
  setUpUnlistedRoom,
  TIM,
  UNLISTED_TEXTS,
  withUnlisted,
} from "@/testing/unlistedRoom.harness";

setUpFakeDialog();
setUpUnlistedRoom();

const focused = () => document.activeElement;
const filled = () => withUnlisted({ unlisted: [TIM, JO] });
const alertElement = () => document.querySelector('[role="alert"]')!;

describe("unlisted-death criterion 6: message and focus, to record", () => {
  it.each([
    ["on_list", UNLISTED_TEXTS.onList, () => nameInput()],
    ["failed", TEXTS.recordFailed, () => button("Registrar")],
  ] as const)(
    "stays on %s, as filled, with the message inside and focus where it says",
    async (problem, message, expected) => {
      drawSection();
      const answer = holdUnlisted(addCall);
      await add("Elis", "2027-03-02");
      await answer(problem);
      expect(dialog()).not.toBeNull();
      expect(alerts()).toEqual([message]);
      expect(dialog()!.textContent).toContain(message);
      expect(nameInput().value).toBe("Elis");
      expect(dateField().value).toBe("2027-03-02");
      expect(focused()).toBe(expected());
    },
  );

  it("shows failed for a call that never reaches the server", async () => {
    drawSection();
    addCall.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await add();
    expect(alerts()).toEqual([TEXTS.recordFailed]);
    expect(dialog()).not.toBeNull();
  });

  it("closes on already_recorded, says so in the section and focuses its button", async () => {
    const { page } = drawSection();
    const answer = holdUnlisted(addCall);
    await add();
    await answer("already_recorded", () =>
      page(withUnlisted({ unlisted: [TIM] })),
    );
    expect(dialog()).toBeNull();
    expect(alerts()).toEqual([TEXTS.alreadyRecorded]);
    expect(section().contains(alertElement())).toBe(true);
    expect(sectionStatus()).toBe("");
    expect(focused()).toBe(addButton());
  });

  it("forgets an old refusal when the dialog is opened again", async () => {
    drawSection();
    addCall.mockResolvedValueOnce({ problem: "on_list" });
    await add("Elis");
    await press(button("Voltar"));
    await press(addButton());
    expect(alerts()).toEqual([]);
    expect(nameInput().value).toBe("");
  });

  it("says a late on_list below the button once the dialog was left", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-07-28T15:00:00Z"));
    drawSection();
    const answer = holdUnlisted(addCall);
    await add("Elis");
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    await press(button("Voltar"));
    await answer("on_list");
    expect(dialog()).toBeNull();
    expect(alerts()).toEqual([UNLISTED_TEXTS.onList]);
    expect(section().contains(alertElement())).toBe(true);
  });
});

describe("unlisted-death criterion 6: message and focus, to undo", () => {
  const moved = [{ name: "Tim Maia", date: "2027-07-27" }, JO];

  it.each([
    ["changed", TEXTS.changed, withUnlisted({ unlisted: moved })],
    ["failed", TEXTS.undoFailed, filled()],
  ] as const)(
    "closes on %s, says so by the name and focuses its Desfazer",
    async (problem, message, after) => {
      const { page } = drawSection(filled());
      const answer = holdUnlisted(dropCall);
      await undo("Tim Maia");
      await answer(problem, () => page(after));
      expect(dialog()).toBeNull();
      expect(alerts()).toEqual([message]);
      expect(alertElement().previousElementSibling).toBe(
        undoButton("Tim Maia"),
      );
      expect(focused()).toBe(undoButton("Tim Maia"));
    },
  );

  it("finds the name again when a friend recorded it with another spelling", async () => {
    const { page } = drawSection(filled());
    const answer = holdUnlisted(dropCall);
    await undo("Jô Soares");
    const respelled = [TIM, { name: "JO SOARES", date: "2027-03-02" }];
    await answer("changed", () => page(withUnlisted({ unlisted: respelled })));
    expect(alerts()).toEqual([TEXTS.changed]);
    expect(alertElement().previousElementSibling).toBe(undoButton("JO SOARES"));
    expect(focused()).toBe(undoButton("JO SOARES"));
  });

  it("shows failed for a call that never reaches the server", async () => {
    drawSection(filled());
    dropCall.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await undo("Jô Soares");
    expect(alerts()).toEqual([TEXTS.undoFailed]);
    expect(focused()).toBe(undoButton("Jô Soares"));
  });

  it("focuses the heading when the Desfazer it should get is gone", async () => {
    const { page } = drawSection(filled());
    const answer = holdUnlisted(dropCall);
    await undo("Tim Maia");
    await answer("changed", () => page(withUnlisted()));
    expect(focused()).toBe(heading());
  });
});

describe.each([
  ["record", addCall, () => add()],
  ["undo", dropCall, () => undo("Tim Maia")],
] as const)("unlisted-death criterion 6: undone, to %s", (_, action, ask) => {
  async function answeredUndone() {
    const { page } = drawSection(filled());
    const answer = holdUnlisted(action);
    await ask();
    return (next: Parameters<typeof page>[0]) =>
      answer("undone", () => page(next));
  }

  it("closes, says so below the heading of a newer draft and focuses it", async () => {
    const answer = await answeredUndone();
    await answer(withUnlisted({ startedAt: NEWER }));
    expect(dialog()).toBeNull();
    expect(alerts()).toEqual([TEXTS.undone]);
    expect(heading().nextElementSibling!.textContent).toBe(TEXTS.undone);
    expect(focused()).toBe(heading());
  });

  it("says nothing when the year has no draft now", async () => {
    const answer = await answeredUndone();
    await answer({ kind: "no_draft", year: 2027 });
    expect(alerts()).toEqual([]);
    expect(focused()).toBe(heading());
  });
});

describe("unlisted-death criterion 6: a message goes when a button is pressed", () => {
  it.each([
    ["Registrar outra pessoa", () => press(addButton())],
    ["another Desfazer", () => press(undoButton("Jô Soares"))],
  ])("goes on %s", async (_, pressIt) => {
    drawSection(filled());
    dropCall.mockResolvedValueOnce({ problem: "failed" });
    await undo("Tim Maia");
    expect(alerts()).toEqual([TEXTS.undoFailed]);
    await pressIt();
    await press(button("Voltar"));
    expect(alerts()).toEqual([]);
  });

  it("stays in its section, leaving the lists' status empty", async () => {
    drawSection(withUnlisted({ deaths: dead(8), unlisted: [TIM] }));
    dropCall.mockResolvedValueOnce({ problem: null });
    await undo("Tim Maia");
    const statuses = [...document.querySelectorAll('[role="status"]')];
    expect(statuses.filter((each) => each.textContent !== "")).toHaveLength(1);
    expect(sectionStatus()).toBe("Registro desfeito: Tim Maia.");
    expect(() => status()).toThrow();
  });
});
