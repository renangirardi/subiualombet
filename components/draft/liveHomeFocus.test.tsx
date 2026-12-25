// docs/features/live-home.md, criterion 3, "Focus": where it goes when an update
// or "Voltar" finds the element gone, with no scroll.
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DraftState } from "@/lib/draft/draftState";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  DRAWN,
  MISSING,
  PICKED,
  READY,
  START_2027,
  UNDO_2027,
  drawHome,
  home,
  homeUpdate,
  orderOf,
  ready,
  setUpLiveHome,
  waiting,
} from "@/testing/liveHome.harness";
import {
  AGAIN,
  TEXTS as LIVE,
  button,
  dialog,
  focused,
  heading,
  press,
  queryButton,
  tick,
  turnTab,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpLiveHome();

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

const title = (name: string) => screen.queryByRole("heading", { name });
const orderTitle = () => title("Ordem do draft de 2027");
const startTitle = () => title("Sorteio da ordem");
const boardLink = () => screen.getByRole("link", { name: /^Abrir o draft/ });

const REDRAWN = home(orderOf({ startedAt: AGAIN }));
const GONE = READY;
const MOVED = home(orderOf({ year: 2026 }), ready(2027));
const SILENT_PICK = home(orderOf({ year: 2028, hasPicks: true }), null);

/** Every call that could move the page under the reader. */
function watchScrolling() {
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  const scroll = vi.fn();
  vi.stubGlobal("scrollTo", scroll);
  vi.stubGlobal("scrollBy", scroll);
  Element.prototype.scrollIntoView = scroll;
  return { focus, scroll };
}

describe("live-home criterion 3: focus and scroll on an update", () => {
  it.each<
    [string, DraftState, () => HTMLElement, DraftState, () => Element | null]
  >([
    [
      "the start button, as the order appears",
      READY,
      () => button(START_2027),
      DRAWN,
      orderTitle,
    ],
    [
      "the undo button, at the first pick",
      DRAWN,
      () => button(UNDO_2027),
      PICKED,
      orderTitle,
    ],
    [
      "the undo button of a draft drawn again, never to the new button",
      DRAWN,
      () => button(UNDO_2027),
      REDRAWN,
      orderTitle,
    ],
    ["the board link, as the order goes", DRAWN, boardLink, GONE, startTitle],
    [
      "the start button, as a friend goes missing",
      READY,
      () => button(START_2027),
      MISSING,
      startTitle,
    ],
    [
      "the waiting heading, as the start replaces it",
      MISSING,
      () => startTitle()!,
      READY,
      startTitle,
    ],
    [
      "the board link, when neither heading is left, to the greeting",
      DRAWN,
      boardLink,
      home(),
      heading,
    ],
  ])(
    "moves focus from %s, without scrolling",
    async (_, first, element, update, target) => {
      drawHome(first);
      element().focus();
      const watched = watchScrolling();
      await homeUpdate(update);
      expect(focused()).toBe(target());
      expect(watched.focus.mock.calls).toEqual([[{ preventScroll: true }]]);
      expect(watched.scroll).not.toHaveBeenCalled();
    },
  );

  it("keeps the focused board link, which now names the other year", async () => {
    drawHome(DRAWN);
    boardLink().focus();
    const link = focused();
    await homeUpdate(MOVED);
    expect(focused()).toBe(link);
    expect(link?.textContent).toBe("Abrir o draft de 2026");
    expect(link?.getAttribute("href")).toBe("/seasons/2026/draft");
  });

  it("moves no focus when nothing focused left the page, and calls for no scroll", async () => {
    drawHome(MISSING);
    const watched = watchScrolling();
    await homeUpdate(home(null, waiting(2)));
    await homeUpdate(READY);
    await homeUpdate(DRAWN);
    await homeUpdate(SILENT_PICK);
    expect(focused()).toBe(document.body);
    expect(watched.focus).not.toHaveBeenCalled();
    expect(watched.scroll).not.toHaveBeenCalled();
  });

  it("moves no focus while a dialog is open", async () => {
    drawHome(DRAWN);
    await press(UNDO_2027);
    const inside = focused();
    await homeUpdate(REDRAWN);
    await homeUpdate(GONE);
    expect(focused()).toBe(inside);
    expect(dialog()!.contains(inside)).toBe(true);
  });

  it("moves focus off the resume button when a return to the tab takes it away", async () => {
    drawHome(DRAWN);
    for (let second = 0; second < 1800; second += 1) {
      await tick(1000);
    }
    button(LIVE.resume).focus();
    const watched = watchScrolling();
    await turnTab("visible");
    expect(focused()).toBe(orderTitle());
    expect(watched.focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  });
});

describe("live-home criterion 3: Voltar and Escape", () => {
  it.each<[string, DraftState, DraftState, () => Element | null]>([
    ["the order is gone", DRAWN, GONE, startTitle],
    ["the order was drawn again", DRAWN, REDRAWN, orderTitle],
    ["the order has a pick", DRAWN, PICKED, orderTitle],
  ])(
    "goes to the headings when the undo button is not that draft's: %s",
    async (_, first, update, target) => {
      drawHome(first);
      await press(UNDO_2027);
      await homeUpdate(update);
      await press("Voltar");
      expect(focused()).toBe(target());
    },
  );

  it.each([
    ["the order took its place", DRAWN, orderTitle],
    ["a friend is missing", MISSING, startTitle],
  ])(
    "goes to the headings when the start button is gone: %s",
    async (_, update, target) => {
      drawHome(READY);
      await press(START_2027);
      await homeUpdate(update);
      await press("Voltar");
      expect(focused()).toBe(target());
    },
  );

  it("goes to the headings for a start button that left and came back", async () => {
    drawHome(READY);
    await press(START_2027);
    await homeUpdate(MISSING);
    await homeUpdate(READY);
    await press("Voltar");
    expect(focused()).toBe(startTitle());
    expect(queryButton(START_2027)).not.toBeNull();
  });

  it("returns to the button that opened it when that one is still there", async () => {
    drawHome(DRAWN);
    await press(UNDO_2027);
    await homeUpdate(home(orderOf({ names: ["Caio", "Ana", "Duda", "Bi"] })));
    await press("Voltar");
    expect(focused()).toBe(button(UNDO_2027));
  });
});

const escape = () =>
  act(async () => {
    fireEvent(dialog()!, new Event("cancel", { cancelable: true }));
  });
const WAYS_BACK: [string, () => Promise<unknown>][] = [
  ["Voltar", () => press("Voltar")],
  ["Escape", escape],
];
const START_2028 = "Sortear a ordem de 2028";
/** The suggested year, the first offered, changes on 1 December. */
const DECEMBER = home(null, ready(2028, 2027));
const choose = (year: number) =>
  act(async () => {
    fireEvent.click(screen.getByRole("radio", { name: String(year) }));
  });

describe("live-home criterion 3: a start button renamed by an update", () => {
  describe.each(WAYS_BACK)("with %s", (_, goBack) => {
    it.each<[number, number, DraftState]>([
      [2027, 2028, home(orderOf(), ready(2028))],
      [2028, 2027, home(orderOf({ year: 2028 }), ready(2027))],
    ])(
      "goes to the order's heading when another friend drew %i, the year asked about",
      async (asked, left, update) => {
        drawHome(READY);
        await choose(asked);
        await press(`Sortear a ordem de ${asked}`);
        await homeUpdate(update);
        await goBack();
        expect(button(`Sortear a ordem de ${left}`)).toBeDefined();
        expect(focused()).toBe(title(`Ordem do draft de ${asked}`));
      },
    );
  });

  it("goes to the start's heading when the suggested year changes while the question is open", async () => {
    drawHome(READY);
    await press(START_2027);
    await homeUpdate(DECEMBER);
    await press("Voltar");
    expect(button(START_2028)).toBeDefined();
    expect(focused()).toBe(startTitle());
  });

  it("returns to the start button when the year moves away and back under the question", async () => {
    drawHome(READY);
    await press(START_2027);
    await homeUpdate(DECEMBER);
    await homeUpdate(READY);
    await press("Voltar");
    expect(focused()).toBe(button(START_2027));
  });

  it("returns to the start button when it still names the year asked about", async () => {
    drawHome(READY);
    await press(START_2027);
    await homeUpdate(home(orderOf({ year: 2028 }), ready(2027)));
    await press("Voltar");
    expect(focused()).toBe(button(START_2027));
  });

  it("keeps the focus on a start button renamed with no question open", async () => {
    drawHome(READY);
    button(START_2027).focus();
    const start = focused();
    await homeUpdate(DECEMBER);
    expect(focused()).toBe(start);
    expect(start).toBe(button(START_2028));
  });

  it("returns to the renamed button when it is asked again and left", async () => {
    drawHome(READY);
    await press(START_2027);
    await homeUpdate(DECEMBER);
    await press("Voltar");
    await press(START_2028);
    await press("Voltar");
    expect(focused()).toBe(button(START_2028));
  });
});
