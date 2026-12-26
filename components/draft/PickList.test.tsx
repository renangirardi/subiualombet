// Criterion 5 of docs/features/pick-from-list.md: each row of "What happens
// around the open list", on the draft's live page, whose updates are held.
import { act, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  TEXTS,
  TWENTY,
  alert,
  boardOf,
  button,
  choose,
  dialog,
  drawLive,
  focused,
  heading,
  last,
  listen,
  onScreen,
  openList,
  pickButton,
  press,
  search,
  searchField,
  setUpFakeRoute,
  tick,
  turnLine,
  update,
} from "@/testing/liveDraft.harness";
import { register } from "@/testing/pickList.harness";

setUpFakeDialog();
setUpFakeRoute();

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

/** Caio's board at his eighth turn, with his pick 1 under this name. */
const eighth = (first: string) =>
  boardOf({ picks: [first, "b", "c", "d", "e", "f", "g"] });
const named = (name: string) => within(dialog()!).getByRole("button", { name });

function watchScrolling() {
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  const scroll = vi.fn();
  vi.stubGlobal("scrollTo", scroll);
  vi.stubGlobal("scrollBy", scroll);
  Element.prototype.scrollIntoView = scroll;
  return { focus, scroll };
}

describe("pick-from-list criterion 5: a correction", () => {
  it("takes a focused name: the list stays, marked, the focus on it, with no message", async () => {
    register("Pelé", "Zico");
    drawLive(eighth("Gal"));
    await openList();
    search("el");
    const name = named("Pelé");
    name.focus();
    const watched = watchScrolling();
    const heard = listen();
    await update(eighth("Pelé"));
    expect(named("Pelé Já escolhido")).toBe(name);
    expect(focused()).toBe(name);
    expect(searchField().value).toBe("el");
    expect(alert()).toBeNull();
    expect(heard()).toEqual([]);
    expect(watched.scroll).not.toHaveBeenCalled();
    expect(watched.focus).not.toHaveBeenCalled();
  });

  it("frees a name: the list stays and the mark goes", async () => {
    register("Pelé");
    drawLive(eighth("Pelé"));
    await openList();
    const name = named("Pelé Já escolhido");
    name.focus();
    await update(eighth("Gal"));
    expect(named("Pelé")).toBe(name);
    expect(name.hasAttribute("aria-disabled")).toBe(false);
    expect(focused()).toBe(name);
  });
});

describe("pick-from-list criterion 5: what closes the list", () => {
  const nineteen = TWENTY.slice(0, 19);

  it.each([
    [
      "this turn gets a pick from another device",
      boardOf(),
      boardOf({ picks: ["Zico"] }),
      TEXTS.turnOver,
      () => turnLine(),
    ],
    [
      "the 20th turn gets a pick",
      boardOf({ own: 4, picks: nineteen }),
      boardOf({ own: 4, picks: TWENTY }),
      TEXTS.turnOver,
      () => turnLine(),
    ],
    ["the draft is undone", boardOf(), null, null, () => heading()],
    [
      "the draft is replaced",
      boardOf(),
      boardOf({ startedAt: AGAIN }),
      TEXTS.undone,
      () => turnLine(),
    ],
    [
      "another friend signs in, not on turn",
      boardOf(),
      boardOf({ own: 2 }),
      null,
      () => turnLine(),
    ],
  ])(
    "closes it when %s, with the message and focus of the table, without scrolling",
    async (_, before, after, message, target) => {
      drawLive(before);
      await openList();
      const watched = watchScrolling();
      await update(after);
      expect(dialog()).toBeNull();
      expect(alert()).toBe(message);
      expect(focused()).toBe(target());
      expect(watched.scroll).not.toHaveBeenCalled();
      for (const [options] of watched.focus.mock.calls) {
        expect(options).toEqual({ preventScroll: true });
      }
    },
  );

  it("puts the message below the turn line, and drops it at the next turn", async () => {
    drawLive(boardOf());
    await openList();
    await update(boardOf({ picks: ["Zico"] }));
    await update(boardOf({ picks: ["Zico"] }));
    expect(alert()).toBe(TEXTS.turnOver);
    const order = turnLine()!.compareDocumentPosition(
      screen.getByRole("alert"),
    );
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await update(boardOf({ picks: ["Zico", "Elis"] }));
    expect(alert()).toBeNull();
  });

  it("does not open it again when the same turn comes back", async () => {
    drawLive(boardOf());
    await openList();
    await update(boardOf({ own: 2 }));
    await update(boardOf());
    expect(dialog()).toBeNull();
  });

  it("says one sentence for the pick that closed it, once it is closed", async () => {
    drawLive(boardOf());
    await openList();
    const heard = listen();
    await update(boardOf({ picks: ["Zico"] }));
    expect(heard()).toEqual(["Caio escolheu Zico. Agora é a vez de: Ana."]);
  });
});

describe("pick-from-list criterion 5: notices and the session", () => {
  it.each([
    ["disconnected", 6000, TEXTS.disconnected],
    ["paused", 30 * 60_000, TEXTS.paused],
  ])(
    "stays when the page is %s, announcing it only once closed",
    async (_, wait, sentence) => {
      drawLive(boardOf());
      await openList();
      searchField().focus();
      const heard = listen();
      // With no answer at all: disconnected, and at 30 minutes paused too.
      await tick(wait);
      expect(dialog()).not.toBeNull();
      expect(focused()).toBe(searchField());
      expect(onScreen(TEXTS.turnOver)).toBeNull();
      expect(heard()).toEqual([]);
      await press("Voltar");
      expect(heard()).toEqual([sentence]);
      expect(focused()).toBe(pickButton());
    },
  );

  it("sends the browser to / when the session is lost", async () => {
    drawLive(boardOf());
    await openList();
    const replace = vi.fn();
    vi.stubGlobal("location", { replace });
    await tick(2000);
    await act(async () => last().respond(401));
    expect(replace).toHaveBeenCalledWith("/");
  });
});

describe("pick-from-list criterion 5: between the list and the confirmation", () => {
  it("says nothing as one gives way to the other", async () => {
    drawLive(boardOf());
    await openList();
    await tick(6000);
    await press("Voltar");
    const heard = listen();
    register("Pelé");
    await choose("Pelé");
    expect(button("Confirmar escolha")).toBeDefined();
    expect(heard()).toEqual([]);
  });

  it("holds a notice through the change of dialog", async () => {
    register("Pelé");
    drawLive(boardOf());
    await openList();
    const heard = listen();
    await tick(6000);
    await press("Pelé");
    expect(heard()).toEqual([]);
    await press("Voltar");
    expect(heard()).toEqual([TEXTS.disconnected]);
  });

  // "The confirmation still never closes by itself."
  it("keeps the confirmation open when the turn then gets a pick", async () => {
    drawLive(boardOf());
    await choose("Pelé");
    await update(boardOf({ picks: ["Zico"] }));
    expect(button("Confirmar escolha")).toBeDefined();
  });
});
