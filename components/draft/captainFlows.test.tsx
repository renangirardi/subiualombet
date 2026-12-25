// Criteria 2 and 6 of docs/features/captain-choice.md: the confirmation, what
// is sent, and the message and focus after each answer.
import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  action,
  alert,
  button,
  buttons,
  captainLine,
  chooseButton,
  confirmName,
  dialog,
  drawRoom,
  escape,
  heading,
  holdAction,
  NEWER,
  overOf,
  press,
  setUpHeldAction,
  TEXTS,
} from "@/testing/captainRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";

setUpFakeDialog();
setUpHeldAction();

const focused = () => document.activeElement;
const sent = () => [...action.mock.calls[0][0].entries()];

describe("captain-choice criterion 2: choose, confirm, final", () => {
  it("opens the confirmation with the name and that it is final, saving nothing", async () => {
    drawRoom();
    await press(chooseButton("Famoso 8"));
    const text = dialog()!.textContent;
    expect(text).toContain("Confirmar seu capitão?");
    expect(text).toContain("Famoso 8");
    expect(text).toContain("Depois de confirmar, não dá para trocar.");
    expect(button("Confirmar capitão")).toBeDefined();
    expect(action).not.toHaveBeenCalled();
  });

  it.each([
    ["Voltar", () => press(button("Voltar"))],
    ["Escape", escape],
  ])(
    "saves nothing on %s, and returns focus to that name's button",
    async (_, leave) => {
      drawRoom();
      await press(chooseButton("Famoso 9"));
      await leave();
      expect(dialog()).toBeNull();
      expect(action).not.toHaveBeenCalled();
      expect(focused()).toBe(chooseButton("Famoso 9"));
      expect(alert()).toBeNull();
    },
  );

  it("sends the year, the draft's moment and the turn, and no more", async () => {
    drawRoom();
    holdAction();
    await confirmName("Famoso 16");
    expect(sent()).toEqual([
      ["year", "2027"],
      ["startedAt", "2027-01-05T12:00:00.000Z"],
      ["number", "16"],
    ]);
  });

  it("shows the captain, with no button and no message, once saved", async () => {
    const { page } = drawRoom();
    const answer = holdAction();
    await confirmName("Famoso 8");
    await answer(null, () => page(overOf({ captains: [8] })));
    expect(dialog()).toBeNull();
    expect(captainLine()!.textContent).toBe("Famoso 8");
    expect(buttons()).toEqual([]);
    expect(alert()).toBeNull();
    expect(focused()).toBe(captainLine());
  });
});

describe("captain-choice criterion 6: what each answer shows and focuses", () => {
  /** The message and the thing right after it. */
  const after = () =>
    document.querySelector('[role="alert"]')!.nextElementSibling;

  it("shows failed above the names, and focuses that name's button", async () => {
    drawRoom();
    const answer = holdAction();
    await confirmName("Famoso 8");
    await answer("failed");
    expect(alert()).toBe(TEXTS.failed);
    expect(after()!.tagName).toBe("UL");
    expect(focused()).toBe(chooseButton("Famoso 8"));
  });

  it("shows failed for a call that never reaches the server", async () => {
    drawRoom();
    action.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await confirmName("Famoso 1");
    expect(alert()).toBe(TEXTS.failed);
    expect(focused()).toBe(chooseButton("Famoso 1"));
  });

  it("shows already_chosen above the captain, and focuses its line", async () => {
    const { page } = drawRoom();
    const answer = holdAction();
    await confirmName("Famoso 8");
    await answer("already_chosen", () => page(overOf({ captains: [1] })));
    expect(alert()).toBe(TEXTS.alreadyChosen);
    expect(after()).toBe(captainLine());
    expect(captainLine()!.textContent).toBe("Famoso 1");
    expect(focused()).toBe(captainLine());
  });

  it("shows undone below the heading of a newer draft, and focuses it", async () => {
    const { page } = drawRoom();
    const answer = holdAction();
    await confirmName("Famoso 8");
    await answer("undone", () =>
      page({ kind: "not_over", year: 2027, startedAt: NEWER }),
    );
    expect(alert()).toBe(TEXTS.undone);
    expect(heading().nextElementSibling!.firstElementChild!.textContent).toBe(
      TEXTS.undone,
    );
    expect(focused()).toBe(heading());
  });

  it("keeps undone below the heading when the newer draft has a captain", async () => {
    const { page } = drawRoom();
    const answer = holdAction();
    await confirmName("Famoso 8");
    await answer("undone", () =>
      page(overOf({ startedAt: NEWER, captains: [1] })),
    );
    expect(heading().nextElementSibling!.textContent).toBe(TEXTS.undone);
    expect(focused()).toBe(heading());
  });

  it("shows no message for an undone draft when the year has none now", async () => {
    const { page } = drawRoom();
    const answer = holdAction();
    await confirmName("Famoso 8");
    await answer("undone", () => page({ kind: "no_draft", year: 2027 }));
    expect(alert()).toBeNull();
    expect(focused()).toBe(heading());
  });

  it("drops the message when an Escolher is pressed again", async () => {
    drawRoom();
    const answer = holdAction();
    await confirmName("Famoso 8");
    await answer("failed");
    await press(chooseButton("Famoso 9"));
    expect(alert()).toBeNull();
    await press(button("Voltar"));
    expect(alert()).toBeNull();
    expect(focused()).toBe(chooseButton("Famoso 9"));
  });
});

describe("captain-choice criterion 6: a choice on its way", () => {
  const unavailable = (name: string) =>
    button(name).getAttribute("aria-disabled");

  it("is sent once, however often it is confirmed", async () => {
    drawRoom();
    holdAction();
    await confirmName("Famoso 8");
    await press(button("Confirmar capitão"));
    await press(button("Confirmar capitão"));
    expect(action).toHaveBeenCalledTimes(1);
    expect(unavailable("Confirmar capitão")).toBe("true");
  });

  it("holds the confirmation for 10 seconds", async () => {
    vi.useFakeTimers();
    drawRoom();
    holdAction();
    await confirmName("Famoso 8");
    await act(() => vi.advanceTimersByTimeAsync(9999));
    await escape();
    await press(button("Voltar"));
    expect(dialog()).not.toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(unavailable("Voltar")).toBe("false");
    await press(button("Voltar"));
    expect(dialog()).toBeNull();
  });

  /** The confirmation left after 10 seconds, with no answer yet. */
  async function leftBehind() {
    vi.useFakeTimers();
    const drawn = drawRoom();
    const answer = holdAction();
    await confirmName("Famoso 8");
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    await press(button("Voltar"));
    return { ...drawn, answer };
  }

  it("lets no Escolher do anything until the answer", async () => {
    await leftBehind();
    const other = chooseButton("Famoso 9");
    expect(other.getAttribute("aria-disabled")).toBe("true");
    await press(other);
    expect(dialog()).toBeNull();
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("returns lost focus to the name asked about, not one pressed meanwhile", async () => {
    const { answer } = await leftBehind();
    await press(chooseButton("Famoso 9"));
    (focused() as HTMLElement).blur();
    await answer("failed");
    expect(focused()).toBe(chooseButton("Famoso 8"));
  });

  it("moves focus to the captain on the answer, when it was lost", async () => {
    const { answer, page } = await leftBehind();
    (focused() as HTMLElement).blur();
    await answer(null, () => page(overOf({ captains: [8] })));
    expect(focused()).toBe(captainLine());
  });

  it("leaves focus where the friend moved it", async () => {
    const { answer } = await leftBehind();
    chooseButton("Famoso 17").focus();
    await answer("failed");
    expect(alert()).toBe(TEXTS.failed);
    expect(focused()).toBe(chooseButton("Famoso 17"));
  });
});

describe("captain-choice: a name corrected while the confirmation is open", () => {
  it("changes nothing there, and confirming saves that pick", async () => {
    const { page } = drawRoom();
    await press(chooseButton("Famoso 1"));
    const picks = ["Corrigido", ...Array(19).fill("Outro")];
    await act(async () => page(overOf({ picks })));
    expect(dialog()!.textContent).toContain("Famoso 1");
    holdAction();
    await press(button("Confirmar capitão"));
    expect(sent()).toContainEqual(["number", "1"]);
  });
});
