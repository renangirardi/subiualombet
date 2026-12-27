// Criteria 1 and 2 of docs/features/live-draft-room.md on the page itself, over
// a route whose answers are held and a controlled clock.
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Shown } from "@/lib/draft/liveBoard";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  TEXTS,
  TWENTY,
  answerNow,
  boardOf,
  button,
  choose,
  correctAction,
  dialog,
  drawLive,
  heading,
  holdAction,
  last,
  now,
  onScreen,
  onTheWay,
  openCorrection,
  pickAction,
  pickButton,
  press,
  requests,
  tick,
  turnLine,
  turnTab,
  update,
  setUpFakeRoute,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

const MINUTE = 60_000;

/**
 * A server whose answer takes a second and holds what was saved when the
 * request left. Returns how long a save made now takes to show.
 */
function server(first: Shown) {
  let saved = first;
  const snapshots = new Map<number, Shown>();
  async function step() {
    for (const [index, request] of requests.entries()) {
      if (!snapshots.has(index)) snapshots.set(index, saved);
      if (request.answered || request.signal.aborted) continue;
      if (now() - request.at < 1000) continue;
      await act(async () => request.answer(snapshots.get(index)!));
    }
  }
  async function run(ms: number) {
    for (let passed = 0; passed < ms; passed += 100) {
      await tick(100);
      await step();
    }
  }
  return {
    run,
    async delayOf(change: Shown, shows: () => boolean) {
      // Just after a request left, which is the longest wait.
      const made = requests.length;
      while (requests.length === made) await run(100);
      saved = change;
      const from = now();
      while (!shows()) await run(100);
      return now() - from;
    },
  };
}

const text = (value: string) => () => onScreen(value) !== null;

/** A text of the board: the announcement repeats the picked name. */
const onBoard = (value: string) =>
  screen.queryByText(value, {
    ignore: "dialog *, [role=status], [role=status] *",
  });

describe("live-draft-room criterion 1: within 5 seconds", () => {
  it("shows Caio's pick on Ana's page, with her turn and button", async () => {
    const ana = boardOf({ own: 2 });
    drawLive(ana);
    const route = server(ana);
    const picked = boardOf({ own: 2, picks: ["Pelé"] });
    const delay = await route.delayOf(picked, () => onBoard("Pelé") !== null);
    expect(delay).toBeLessThanOrEqual(5000);
    expect(screen.getByText(TEXTS.yourTurn)).toBeDefined();
    expect(pickButton()).not.toBeNull();
  });

  it("shows a correction", async () => {
    const first = boardOf({ picks: ["Pele"], own: 2 });
    drawLive(first);
    const fixed = boardOf({ picks: ["Pelé"], own: 2 });
    expect(
      await server(first).delayOf(fixed, text("Pelé")),
    ).toBeLessThanOrEqual(5000);
    expect(screen.queryByText("Pele")).toBeNull();
  });

  it("turns 'no draft' into the board after a draw, and back after an undo", async () => {
    drawLive(null);
    const route = server(null);
    const drawn = () => turnLine() !== null;
    expect(await route.delayOf(boardOf(), drawn)).toBeLessThanOrEqual(5000);
    expect(onScreen(TEXTS.noDraft)).toBeNull();
    expect(await route.delayOf(null, text(TEXTS.noDraft))).toBeLessThanOrEqual(
      5000,
    );
    expect(turnLine()).toBeNull();
  });

  it("shows a whole draft of 20 picks, one by one, and then stops", async () => {
    drawLive(boardOf());
    for (let count = 1; count <= 20; count += 1) {
      await update(boardOf({ picks: TWENTY.slice(0, count) }));
      expect(onBoard(`Nome ${count}`)).not.toBeNull();
    }
    const made = requests.length;
    await tick(31 * MINUTE);
    expect(requests).toHaveLength(made);
    expect(dialog()?.textContent).toContain("O draft terminou");
  });
});

describe("live-draft-room criterion 2: the page that asks", () => {
  it.each([
    ["a year with no draft", 2028, null],
    ["an unfinished draft of 2020", 2020, boardOf({ year: 2020 })],
  ])("asks for %s", async (_, year, board) => {
    drawLive(board, { year });
    await tick(2000);
    expect(last().url).toBe(`/api/seasons/${year}`);
  });

  it("never asks for an address with no valid year", async () => {
    drawLive(null, { year: null });
    await turnTab("visible");
    await tick(31 * MINUTE);
    expect(requests).toHaveLength(0);
    expect(onScreen(TEXTS.paused)).toBeNull();
    expect(onScreen(/Sem conexão/)).toBeNull();
  });

  it("pauses at 30 minutes although the friend types and presses", async () => {
    drawLive(boardOf());
    for (let minute = 0; minute < 30; minute += 1) {
      await choose(`Pelé ${minute}`);
      await press("Voltar");
      expect(onScreen(TEXTS.paused)).toBeNull();
      await tick(MINUTE);
    }
    expect(onScreen(TEXTS.paused)).not.toBeNull();
    expect(button(TEXTS.resume)).toBeDefined();
  });

  it("resumes by the button, asking at once, with focus on the turn line", async () => {
    drawLive(boardOf());
    await tick(30 * MINUTE);
    const made = requests.length;
    await press(TEXTS.resume);
    expect(onScreen(TEXTS.paused)).toBeNull();
    expect(requests).toHaveLength(made + 1);
    expect(document.activeElement).toBe(turnLine());
  });

  it("resumes on a page without a draft with focus on the heading", async () => {
    drawLive(null);
    await tick(30 * MINUTE);
    await press(TEXTS.resume);
    expect(document.activeElement).toBe(heading());
    expect(onTheWay()).toHaveLength(1);
  });

  it("ends a pause by the change one's own pick brings", async () => {
    const view = drawLive(boardOf());
    await choose("Pelé");
    await tick(30 * MINUTE);
    expect(onScreen(TEXTS.paused)).not.toBeNull();
    const made = requests.length;
    const answer = holdAction(pickAction);
    await press("Confirmar escolha");
    await answer(null, () => view.page(boardOf({ picks: ["Pelé"] })));
    expect(onScreen(TEXTS.paused)).toBeNull();
    expect(requests).toHaveLength(made + 1);
    await answerNow(boardOf({ picks: ["Pelé", "Zico"] }));
    expect(onBoard("Zico")).not.toBeNull();
    expect(requests).toHaveLength(made + 1);
  });

  it("drops a poll that a pick's page crossed, and asks again at once", async () => {
    const view = drawLive(boardOf());
    await choose("Pelé");
    await tick(2000);
    const crossed = last();
    const answer = holdAction(pickAction);
    await press("Confirmar escolha");
    await answer(null, () => view.page(boardOf({ picks: ["Pelé"] })));
    await act(async () => crossed.answer(boardOf()));
    expect(onScreen("Pelé")).not.toBeNull();
    expect(onTheWay()).toHaveLength(1);
    expect(last()).not.toBe(crossed);
  });

  it.each([
    ["a pick", pickAction],
    ["a correction", correctAction],
  ])(
    "never lets a pick disappear when the page of %s is older than an update",
    async (_, action) => {
      const view = drawLive(boardOf({ picks: ["a"], own: 1 }));
      const answer = holdAction(action);
      if (action === pickAction) {
        await update(boardOf({ picks: ["a"], own: 2 }));
        await choose("Pelé");
        await press("Confirmar escolha");
      } else {
        await openCorrection("a", "b");
        await press("Salvar correção");
      }
      await update(boardOf({ picks: ["a", "Zico"] }));
      await answer(null, () => view.page(boardOf({ picks: ["a"] })));
      expect(onBoard("Zico")).not.toBeNull();
    },
  );

  it("takes the page of one's own save as it is when no update crossed the call", async () => {
    const view = drawLive(boardOf({ picks: ["a"] }));
    await update(boardOf({ picks: ["a", "Zico"] }));
    const answer = holdAction(correctAction);
    await openCorrection("a", "b");
    await press("Salvar correção");
    // Zico was deleted by hand before the save.
    await answer(null, () => view.page(boardOf({ picks: ["b"] })));
    expect(onScreen("Zico")).toBeNull();
  });

  it("starts asking again when a finished draft is replaced by a new one", async () => {
    drawLive(boardOf({ picks: TWENTY }));
    await tick(MINUTE);
    expect(requests).toHaveLength(0);
    await turnTab("visible");
    await answerNow(boardOf({ startedAt: AGAIN }));
    expect(screen.queryByText("Nome 1")).toBeNull();
    await tick(2000);
    expect(requests).toHaveLength(2);
  });
});

describe("live-draft-room criterion 4: a lost session", () => {
  it("sends the browser to `/` on a 401, as a reload would", async () => {
    const replace = vi.fn();
    vi.stubGlobal("location", { replace });
    drawLive(boardOf());
    await tick(2000);
    await act(async () => last().respond(401, { error: "NOT_SIGNED_IN" }));
    expect(replace).toHaveBeenCalledExactlyOnceWith("/");
    await tick(MINUTE);
    expect(requests).toHaveLength(1);
  });
});

describe("live-draft-room: what is left behind", () => {
  it.each([
    ["once", false],
    ["in Strict Mode", true],
  ])(
    "asks one request at a time, and leaves no timer, %s",
    async (_, strict) => {
      const view = drawLive(boardOf(), { strict });
      await tick(2000);
      expect(requests).toHaveLength(1);
      await answerNow(boardOf({ picks: ["Pelé"] }));
      await tick(2000);
      expect(requests).toHaveLength(2);
      expect(onTheWay()).toHaveLength(1);
      view.unmount();
      await tick(0);
      expect(onTheWay()).toHaveLength(0);
      await turnTab("visible");
      await tick(31 * MINUTE);
      expect(requests).toHaveLength(2);
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it("draws the confirmation's dialog outside the board that an undo removes", async () => {
    drawLive(boardOf());
    await choose("Pelé");
    await update(null);
    expect(dialog()).not.toBeNull();
  });

  it("is not drawn by the server with a notice or an announcement", () => {
    render(<div />);
    drawLive(boardOf());
    expect(onScreen(TEXTS.paused)).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");
    expect(pickAction).not.toHaveBeenCalled();
  });
});
