// Criterion 3 of docs/features/live-draft-room.md, "Focus" and "Scroll".
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  TEXTS,
  boardOf,
  button,
  choose,
  dialog,
  drawLive,
  focused,
  heading,
  openCorrection,
  pickButton,
  press,
  tick,
  turnLine,
  turnTab,
  update,
  setUpFakeRoute,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

const link = () => screen.getByRole("link", { name: "Voltar ao início" });
const taken = boardOf({ picks: ["Zico"] });

/** Every call that could move the page under the reader. */
function watchScrolling() {
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  const scrollTo = vi.fn();
  const scrollIntoView = vi.fn();
  vi.stubGlobal("scrollTo", scrollTo);
  vi.stubGlobal("scrollBy", scrollTo);
  Element.prototype.scrollIntoView = scrollIntoView;
  return { focus, scrollTo, scrollIntoView };
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

describe("live-draft-room criterion 3: focus and scroll on an update", () => {
  it.each([
    ["the pick button", () => pickButton()!, taken, () => turnLine()],
    [
      "a correction button",
      () => button("Corrigir a"),
      boardOf({ picks: ["a"], own: 2 }),
      () => turnLine(),
    ],
    [
      "the link back, as the board appears",
      () => link(),
      boardOf(),
      () => turnLine(),
    ],
    ["the link back, as the board goes", () => link(), null, () => heading()],
    ["the turn line, as the draft goes", () => turnLine()!, null, heading],
  ])(
    "moves focus from %s, without scrolling",
    async (name, element, board, target) => {
      const first = name.includes("correction")
        ? boardOf({ picks: ["a"] })
        : name.includes("appears")
          ? null
          : boardOf();
      drawLive(first);
      element().focus();
      const watched = watchScrolling();
      await update(board);
      expect(focused()).toBe(target());
      expect(watched.focus.mock.calls).toEqual([[{ preventScroll: true }]]);
      expect(watched.scrollTo).not.toHaveBeenCalled();
      expect(watched.scrollIntoView).not.toHaveBeenCalled();
    },
  );

  it("leaves focus on what is still there, or on nothing", async () => {
    drawLive(boardOf());
    const watched = watchScrolling();
    await update(taken);
    expect(focused()).toBe(document.body);
    link().focus();
    watched.focus.mockClear();
    await update(boardOf({ picks: ["Zico", "Elis"] }));
    await press("Continuar");
    expect(focused()).toBe(link());
    expect(watched.focus.mock.calls.at(-1)).toEqual([{ preventScroll: true }]);
    expect(watched.scrollTo).not.toHaveBeenCalled();
    expect(watched.scrollIntoView).not.toHaveBeenCalled();
  });

  it("moves no focus while a dialog is open", async () => {
    drawLive(boardOf());
    await choose("Pelé");
    const inside = button("Voltar");
    expect(focused()).toBe(inside);
    await update(taken);
    await update(boardOf({ startedAt: AGAIN, own: 2 }));
    expect(focused()).toBe(inside);
  });

  it("gives the turn line the focus of a dialog that closes to a button no longer there", async () => {
    drawLive(boardOf({ picks: ["a"] }));
    await openCorrection("a");
    await update(boardOf({ picks: ["a"], own: 2 }));
    await press("Voltar");
    expect(focused()).toBe(turnLine());
  });

  it("asks for no scroll when the draft goes from under a correction", async () => {
    drawLive(boardOf({ picks: ["a"] }));
    await openCorrection("a");
    const watched = watchScrolling();
    await update(null);
    expect(focused()).toBe(heading());
    expect(watched.focus.mock.calls.at(-1)).toEqual([{ preventScroll: true }]);
    expect(watched.scrollTo).not.toHaveBeenCalled();
  });

  it("moves focus off the resume button when a return to the tab takes it away", async () => {
    drawLive(boardOf());
    await tick(30 * 60_000);
    button(TEXTS.resume).focus();
    const watched = watchScrolling();
    await turnTab("visible");
    expect(focused()).toBe(turnLine());
    expect(watched.focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  });

  it("moves no focus as the disconnected notice comes and goes", async () => {
    drawLive(boardOf());
    pickButton()!.focus();
    const button = focused();
    await tick(6000);
    await update(boardOf());
    expect(focused()).toBe(button);
  });

  // "An update moves it only if the focused element left the page": picks may
  // be deleted by hand, and a turn saved again.
  it("opens no dialog by itself when a turn whose correction was open is saved again", async () => {
    drawLive(boardOf({ picks: ["a"] }));
    await openCorrection("a");
    await update(boardOf());
    expect(focused()).toBe(turnLine());
    link().focus();
    await update(boardOf({ picks: ["c"] }));
    expect(focused()).toBe(link());
    expect(dialog()).toBeNull();
  });
});
