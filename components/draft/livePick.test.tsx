// Criterion 3 of docs/features/live-draft-room.md: the pick in hand, its
// messages and a lost answer, as updates arrive.
import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  TEXTS,
  alert,
  boardOf,
  button,
  choose,
  dialog,
  drawLive,
  focused,
  heading,
  holdAction,
  onScreen,
  openList,
  pickAction,
  pickButton,
  press,
  queryButton,
  search,
  searchField,
  searchKept,
  turnLine,
  update,
  setUpFakeRoute,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

const confirm = () => press("Confirmar escolha");
const sent = () => Object.fromEntries(pickAction.mock.calls[0][0]);
const taken = boardOf({ picks: ["Zico"] });

describe("live-draft-room criterion 3: the confirmation stays open", () => {
  const cases = [
    ["the turn taken", taken, "turn_over", TEXTS.turnOver, () => turnLine()],
    ["the draft undone", null, "undone", null, () => heading()],
    [
      "a new draft",
      boardOf({ startedAt: AGAIN, own: 2 }),
      "undone",
      TEXTS.undone,
      () => turnLine(),
    ],
  ] as const;

  it.each(cases)(
    "through an update with %s, and confirming gets `%s`",
    async (_, board, problem, message, target) => {
      const view = drawLive(boardOf());
      await choose("Pelé");
      await update(board);
      expect(dialog()).not.toBeNull();
      const answer = holdAction(pickAction);
      await confirm();
      expect(sent()).toMatchObject({ number: "1", name: "Pelé" });
      await answer(problem, () => view.page(board));
      expect(dialog()).toBeNull();
      expect(alert()).toBe(message);
      expect(focused()).toBe(target());
    },
  );

  it.each(cases)(
    "through an update with %s, and 'Voltar' leaves focus on the page",
    async (_, board, __, ___, target) => {
      drawLive(boardOf());
      await choose("Pelé");
      await update(board);
      await press("Voltar");
      expect(dialog()).toBeNull();
      expect(focused()).toBe(target());
      expect(pickAction).not.toHaveBeenCalled();
    },
  );

  it("on a turn taken elsewhere, with two turns in a row: an empty search, and 'Voltar' returns to its button", async () => {
    const three = ["a", "b", "c"];
    drawLive(boardOf({ own: 4, picks: three }));
    await choose("Pelé");
    await update(boardOf({ own: 4, picks: [...three, "Zico"] }));
    expect(dialog()).not.toBeNull();
    await press("Voltar");
    expect(focused()).toBe(button("Escolher um nome"));
    expect(await searchKept()).toBe("");
  });

  it("when another friend signs in on this browser, and sending gets `failed`", async () => {
    drawLive(boardOf());
    await choose("Pelé");
    await update(boardOf({ own: 2 }));
    expect(dialog()).not.toBeNull();
    const answer = holdAction(pickAction);
    await confirm();
    await answer("failed");
    expect(alert()).toBe(TEXTS.pickFailed);
  });
});

describe("live-draft-room criterion 3: the search text", () => {
  it("keeps its text, caret and focus through updates of the same turn", async () => {
    drawLive(boardOf());
    await openList();
    const field = searchField();
    search("Pelé Arantes");
    field.focus();
    field.setSelectionRange(2, 4);
    await update(boardOf({ names: ["Caio S.", "Ana", "Duda", "Bia"] }));
    await update(boardOf({ names: ["Caio S.", "Ana B.", "Duda", "Bia"] }));
    expect(searchField()).toBe(field);
    expect(field.value).toBe("Pelé Arantes");
    expect([field.selectionStart, field.selectionEnd]).toEqual([2, 4]);
    expect(focused()).toBe(field);
  });

  it.each([
    ["the turn passes", taken],
    ["the draft is undone", null],
    ["another friend signs in", boardOf({ own: 2 })],
  ])("goes, with its text, when %s", async (_, board) => {
    drawLive(boardOf());
    await openList();
    search("Pelé");
    await press("Voltar");
    await update(board);
    expect(pickButton()).toBeNull();
    await update(boardOf({ startedAt: AGAIN }));
    expect(await searchKept()).toBe("");
  });

  it("appears, empty, for the friend who signs in on their turn", async () => {
    drawLive(boardOf({ own: 2 }));
    await update(boardOf({ own: 1 }));
    expect(onScreen(TEXTS.yourTurn)).not.toBeNull();
    expect(queryButton("Escolher um nome")).not.toBeNull();
    expect(await searchKept()).toBe("");
  });
});

describe("live-draft-room criterion 3: the messages of a pick", () => {
  async function refused(
    problem: "name_taken" | "not_registered" | "turn_over" | "undone",
  ) {
    const view = drawLive(boardOf());
    await choose("Pelé");
    const answer = holdAction(pickAction);
    await confirm();
    await answer(problem);
    return view;
  }

  const rename = boardOf({ names: ["Caio S.", "Ana", "Duda", "Bia"] });

  it("stays through an update of the same turn, and goes at the turn's change", async () => {
    await refused("name_taken");
    await update(rename);
    expect(alert()).toBe(TEXTS.pickTaken);
    await update(taken);
    expect(alert()).toBeNull();
  });

  it("goes at a change of draft", async () => {
    await refused("name_taken");
    await update(boardOf({ startedAt: AGAIN }));
    expect(alert()).toBeNull();
  });

  it("`not_registered` goes at the turn's change too", async () => {
    await refused("not_registered");
    expect(alert()).toBe(
      "Este nome não está na lista. Escolha outro ou cadastre este.",
    );
    await update(rename);
    expect(alert()).not.toBeNull();
    await update(taken);
    expect(alert()).toBeNull();
  });

  it("is shown when it arrives with its new page, and goes at the change after", async () => {
    const view = drawLive(boardOf());
    await choose("Pelé");
    const answer = holdAction(pickAction);
    await confirm();
    await answer("turn_over", () => view.page(taken));
    expect(alert()).toBe(TEXTS.turnOver);
    await update(boardOf({ picks: ["Zico", "Elis"] }));
    expect(alert()).toBeNull();
  });

  it("`undone` with nothing to show is over: a later draw does not bring it back", async () => {
    const view = drawLive(boardOf());
    await choose("Pelé");
    const answer = holdAction(pickAction);
    await confirm();
    await answer("undone", () => view.page(null));
    expect(alert()).toBeNull();
    await update(boardOf({ startedAt: AGAIN }));
    expect(alert()).toBeNull();
  });
});

describe("live-draft-room criterion 3: a lost answer to a pick", () => {
  async function onItsWay() {
    drawLive(boardOf());
    await choose("Pelé");
    const answer = holdAction(pickAction);
    await confirm();
    return answer;
  }

  it("is taken as saved when the screen shows that turn with the name sent", async () => {
    const answer = await onItsWay();
    await update(boardOf({ picks: ["Pelé"] }));
    await answer("failed");
    expect(alert()).toBeNull();
    expect(focused()).toBe(turnLine());
  });

  it("is taken so too when the call never reached the server", async () => {
    drawLive(boardOf());
    await choose("Pelé");
    let lose!: () => void;
    pickAction.mockReturnValueOnce(
      new Promise((_, reject) => {
        lose = () => reject(new TypeError("Failed to fetch"));
      }),
    );
    await confirm();
    await update(boardOf({ picks: ["Pelé"] }));
    await act(async () => lose());
    expect(alert()).toBeNull();
    expect(dialog()).toBeNull();
  });

  it.each([
    ["nothing changed", boardOf()],
    ["the turn has another name", boardOf({ picks: ["Pele"] })],
    [
      "another draft has the name",
      boardOf({ startedAt: AGAIN, picks: ["Pelé"] }),
    ],
  ])("says `failed` when %s", async (_, board) => {
    const answer = await onItsWay();
    await update(board);
    await answer("failed");
    expect(alert()).toBe(TEXTS.pickFailed);
  });

  it("does not take `name_taken` as saved", async () => {
    const answer = await onItsWay();
    await update(boardOf({ picks: ["Pelé"] }));
    await answer("name_taken");
    expect(alert()).toBe(TEXTS.pickTaken);
  });
});
