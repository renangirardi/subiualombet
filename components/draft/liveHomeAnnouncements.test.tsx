// docs/features/live-home.md, criterion 6: what is read out on `/`, and the
// automated accessibility checks with each notice.
import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DraftState } from "@/lib/draft/draftState";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  DRAWN,
  FRIENDS,
  MISSING,
  PICKED,
  READY,
  START_2027,
  TEXTS,
  UNDO_2027,
  drawHome,
  holdStart,
  holdUndo,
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
  announcer,
  dialog,
  focused,
  last,
  listen,
  press,
  tick,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpLiveHome();

const failNow = () => act(async () => last().lose());
const renamed = home(null, {
  kind: "waiting",
  names: ["Ana", "Beatriz"],
  missing: 2,
});

describe("live-home criterion 6: one hidden status element", () => {
  it.each<[string, DraftState]>([
    ["someone is missing", MISSING],
    ["there is a start", READY],
    ["the page is over", PICKED],
  ])("is there, empty, at load when %s", (_, state) => {
    drawHome(state);
    expect(screen.getAllByRole("status")).toEqual([announcer()]);
    expect(announcer().textContent).toBe("");
  });
});

describe("live-home criterion 6: each row of the announcements", () => {
  it.each<[string, DraftState, DraftState, string]>([
    ["an order where there was none", READY, DRAWN, TEXTS.drawn],
    ["an order where someone was missing", MISSING, DRAWN, TEXTS.drawn],
    [
      "another draft of the same year",
      DRAWN,
      home(orderOf({ startedAt: AGAIN })),
      TEXTS.redrawn,
    ],
    [
      "another year's order in its place",
      DRAWN,
      home(orderOf({ year: 2026 }), ready(2027)),
      TEXTS.moved,
    ],
    ["no order any more", DRAWN, READY, TEXTS.gone],
    ["no order, and someone missing", DRAWN, MISSING, TEXTS.gone],
    ["the first pick", DRAWN, PICKED, TEXTS.picked],
    [
      "one friend fewer missing",
      home(null, waiting(2)),
      MISSING,
      `Mais um amigo entrou. ${TEXTS.oneMissing}`,
    ],
    [
      "two friends fewer missing",
      home(null, waiting(3)),
      MISSING,
      `Mais 2 amigos entraram. ${TEXTS.oneMissing}`,
    ],
    [
      "more friends missing",
      MISSING,
      home(null, waiting(2)),
      "Faltam 2 amigos.",
    ],
    ["a start that must wait again", READY, MISSING, TEXTS.oneMissing],
    ["someone missing, then a start", MISSING, READY, TEXTS.ready],
    [
      "a friend signs in as another's name changes",
      home(null, waiting(3)),
      renamed,
      "Mais um amigo entrou. Faltam 2 amigos.",
    ],
  ])("says %s, once", async (_, first, update, sentence) => {
    drawHome(first);
    const heard = listen();
    await homeUpdate(update);
    expect(heard()).toEqual([sentence]);
    // A finished page asks no more.
    if (update !== PICKED) await homeUpdate(update);
    expect(heard()).toEqual([sentence]);
  });

  it("reads an equal sentence again when it happens again", async () => {
    drawHome(READY);
    const heard = listen();
    await homeUpdate(MISSING);
    await homeUpdate(READY);
    await homeUpdate(MISSING);
    expect(heard()).toEqual([TEXTS.oneMissing, TEXTS.ready, TEXTS.oneMissing]);
  });

  it.each<[string, DraftState, DraftState]>([
    ["the years offered", READY, home(null, ready(2028, 2027))],
    ["names", DRAWN, home(orderOf({ names: [...FRIENDS].reverse() }))],
    [
      "photos",
      DRAWN,
      home({
        ...orderOf(),
        players: orderOf().players.map((player) => ({
          ...player,
          imageUrl: "https://x.test/a.png",
        })),
      }),
    ],
    ["the names of who is in", home(null, waiting(2)), renamed],
  ])("says nothing for %s", async (_, first, update) => {
    drawHome(first);
    const heard = listen();
    await homeUpdate(update);
    expect(heard()).toEqual([]);
  });

  it.each<[string, () => Promise<unknown>, string]>([
    ["the disconnected notice", () => tick(6000), LIVE.disconnected],
    [
      "the pause",
      async () => {
        for (let second = 0; second < 1800; second += 1) await tick(1000);
      },
      LIVE.paused,
    ],
  ])("says the text of %s", async (_, wait, sentence) => {
    drawHome(DRAWN);
    const heard = listen();
    await wait();
    expect(heard().at(-1)).toBe(sentence);
    expect(heard().filter((each) => each === sentence)).toHaveLength(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says the connection is back when the notice goes by itself", async () => {
    drawHome(DRAWN);
    const heard = listen();
    await tick(2000);
    await failNow();
    await tick(4000);
    await homeUpdate(DRAWN);
    expect(heard()).toEqual([LIVE.disconnected, LIVE.reconnected]);
  });
});

describe("live-home criterion 6: one's own start and undo", () => {
  it.each<[string, DraftState, DraftState]>([
    ["start", READY, DRAWN],
    ["undo", DRAWN, READY],
  ])("does not announce the %s", async (action, first, page) => {
    const view = drawHome(first);
    const heard = listen();
    const call = action === "start" ? holdStart() : holdUndo();
    await press(action === "start" ? START_2027 : UNDO_2027);
    await press(action === "start" ? "Confirmar sorteio" : "Sim, desfazer");
    const result = action === "start" ? { failed: false } : { problem: null };
    await call.answer(result as never, () => view.page(page));
    expect(dialog()).toBeNull();
    expect(heard()).toEqual([]);
    // The next change by another is told again.
    await homeUpdate(first);
    expect(heard()).toEqual([first === READY ? TEXTS.gone : TEXTS.drawn]);
  });

  it.each<[string, DraftState, DraftState]>([
    ["start", READY, DRAWN],
    ["undo", DRAWN, READY],
  ])(
    "does not announce the %s answered after the friend left the dialog",
    async (action, first, page) => {
      const view = drawHome(first);
      const heard = listen();
      const call = action === "start" ? holdStart() : holdUndo();
      await press(action === "start" ? START_2027 : UNDO_2027);
      await press(action === "start" ? "Confirmar sorteio" : "Sim, desfazer");
      // After 10 seconds with no answer, the way back opens.
      for (let update = 0; update < 5; update += 1) await homeUpdate(first);
      await press("Voltar");
      expect(dialog()).toBeNull();
      const result = action === "start" ? { failed: false } : { problem: null };
      await call.answer(result as never, () => view.page(page));
      expect(heard()).toEqual([]);
    },
  );

  it("does not announce what an update showed before the answer arrived", async () => {
    drawHome(READY);
    const heard = listen();
    const call = holdStart();
    await press(START_2027);
    await press("Confirmar sorteio");
    await homeUpdate(DRAWN);
    await call.lose();
    expect(heard()).toEqual([]);
  });

  it("still says that the connection was lost, when the answer arrives", async () => {
    drawHome(READY);
    const heard = listen();
    const call = holdStart();
    await press(START_2027);
    await press("Confirmar sorteio");
    await tick(6000);
    expect(heard()).toEqual([]);
    await call.answer({ failed: false });
    expect(heard()).toEqual([LIVE.disconnected]);
  });
});

describe("live-home criterion 6: a dialog open", () => {
  it.each<[string, DraftState, string]>([
    ["a start", READY, START_2027],
    ["an undo", DRAWN, UNDO_2027],
  ])(
    "says nothing under %s, and one announcement after Voltar",
    async (_, first, opener) => {
      drawHome(first);
      const heard = listen();
      await press(opener);
      await homeUpdate(MISSING);
      await homeUpdate(home(orderOf({ startedAt: AGAIN })));
      await tick(6000);
      expect(heard()).toEqual([]);
      await press("Voltar");
      expect(heard()).toEqual([
        `${LIVE.disconnected} ${first === READY ? TEXTS.drawn : TEXTS.redrawn}`,
      ]);
    },
  );

  it("says one announcement for two changes", async () => {
    drawHome(MISSING);
    const heard = listen();
    await homeUpdate(READY);
    await press(START_2027);
    await homeUpdate(DRAWN);
    await homeUpdate(PICKED);
    await press("Voltar");
    expect(heard()).toEqual([TEXTS.ready, TEXTS.drawn]);
  });

  it("says nothing when the changes undo each other", async () => {
    drawHome(READY);
    const heard = listen();
    await press(START_2027);
    await homeUpdate(DRAWN);
    await homeUpdate(READY);
    await press("Voltar");
    expect(heard()).toEqual([]);
    expect(focused()).not.toBe(document.body);
  });
});

describe("live-home criterion 6: accessibility", () => {
  it.each<[string, DraftState]>([
    ["someone missing", MISSING],
    ["a start", READY],
    ["an order", DRAWN],
  ])("has no violation with %s, disconnected", async (_, state) => {
    const { container } = drawHome(state);
    await tick(6000);
    expect(
      screen.getByText(/^Sem conexão com o draft/, { ignore: "span" }),
    ).toBeDefined();
    vi.useRealTimers();
    await expectNoA11yViolations(container);
  });

  it.each<[string, DraftState]>([
    ["someone missing", MISSING],
    ["a start", READY],
    ["an order", DRAWN],
  ])("has no violation with %s, paused", async (_, state) => {
    const { container } = drawHome(state);
    for (let second = 0; second < 1800; second += 1) await tick(1000);
    expect(screen.getByRole("button", { name: LIVE.resume })).toBeDefined();
    vi.useRealTimers();
    await expectNoA11yViolations(container);
  });
});
