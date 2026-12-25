// docs/features/live-home.md, criterion 3: a lost answer is read again against
// the screen, and a message of a start or undo ends at the next change.
import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DraftState } from "@/lib/draft/draftState";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  DRAWN,
  MISSING,
  PICKED,
  READY,
  START_2027,
  TEXTS,
  UNDO_2027,
  answerHome,
  drawHome,
  holdStart,
  holdUndo,
  home,
  homeUpdate,
  orderOf,
  ready,
  setUpLiveHome,
} from "@/testing/liveHome.harness";
import {
  AGAIN,
  STARTED,
  alert,
  button,
  focused,
  press,
  queryButton,
  turnTab,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpLiveHome();

const EARLIER = "2027-01-05T11:00:00.000Z";
const orderTitle = () =>
  screen.getByRole("heading", { name: /^Ordem do draft/ });
const drawn = (startedAt: string) => home(orderOf({ startedAt }));
const OTHER_DRAWN = home(orderOf({ year: 2028 }), ready(2027));

async function startAndHold(first = READY) {
  const view = drawHome(first);
  const call = holdStart();
  await press(START_2027);
  await press("Confirmar sorteio");
  return { ...view, call };
}

async function undoAndHold(first = DRAWN) {
  const view = drawHome(first);
  const call = holdUndo();
  await press(UNDO_2027);
  await press("Sim, desfazer");
  return { ...view, call };
}

describe("live-home criterion 3: a lost answer to a start", () => {
  it.each<[string, DraftState]>([
    ["with no pick", DRAWN],
    ["with a pick", PICKED],
  ])(
    "is done, with no message, when the screen shows the year's order %s",
    async (_, update) => {
      const { call } = await startAndHold();
      await homeUpdate(update);
      await call.lose();
      expect(alert()).toBeNull();
      expect(focused()).toBe(orderTitle());
    },
  );

  it("is done the same way when the action itself answers failed", async () => {
    const { call } = await startAndHold();
    await homeUpdate(DRAWN);
    await call.answer({ failed: true });
    expect(alert()).toBeNull();
  });

  // The start of 2027 is still offered, so only the reading hides the message.
  it("is done for 2028 when the screen shows its order beside the start of 2027", async () => {
    drawHome(READY);
    const call = holdStart();
    await act(async () => {
      fireEvent.click(screen.getByRole("radio", { name: "2028" }));
    });
    await press("Sortear a ordem de 2028");
    await press("Confirmar sorteio");
    await homeUpdate(OTHER_DRAWN);
    await call.lose();
    expect(alert()).toBeNull();
    expect(button(START_2027)).toBeDefined();
  });

  it.each<[string, DraftState]>([
    ["nothing changed", READY],
    ["only another year's order is shown", OTHER_DRAWN],
  ])("stays failed when %s", async (_, update) => {
    const { call } = await startAndHold();
    await homeUpdate(update);
    await call.lose();
    expect(alert()).toBe(TEXTS.startFailed);
  });
});

describe("live-home criterion 3: a lost answer to an undo", () => {
  it("is `picked` when the screen shows that draft with a pick", async () => {
    const { call } = await undoAndHold();
    await homeUpdate(PICKED);
    await call.lose();
    expect(alert()).toBe(TEXTS.picked);
    expect(queryButton(UNDO_2027)).toBeNull();
    expect(focused()).toBe(orderTitle());
  });

  it("is `replaced` when the screen shows a newer draft of that year", async () => {
    const { call } = await undoAndHold();
    await homeUpdate(drawn(AGAIN));
    await call.lose();
    expect(alert()).toBe(TEXTS.replaced);
  });

  it.each<[string, DraftState]>([
    ["no order at all", READY],
    ["only another year's order", OTHER_DRAWN],
  ])(
    "is done, with no message, when the screen shows %s",
    async (_, update) => {
      const { call } = await undoAndHold();
      await homeUpdate(update);
      await call.lose();
      expect(alert()).toBeNull();
    },
  );

  it.each<[string, DraftState]>([
    ["that draft with no pick", DRAWN],
    ["an earlier draft of that year", drawn(EARLIER)],
  ])("stays failed when the screen shows %s", async (_, update) => {
    const { call } = await undoAndHold();
    await homeUpdate(update);
    await call.lose();
    expect(alert()).toBe(TEXTS.undoFailed);
  });

  it("reads the answered `failed` the same way", async () => {
    const { call } = await undoAndHold();
    await homeUpdate(PICKED);
    await call.answer({ problem: "failed" });
    expect(alert()).toBe(TEXTS.picked);
  });

  it("leaves the server's other answers as they are", async () => {
    const { call } = await undoAndHold();
    await homeUpdate(DRAWN);
    await call.answer({ problem: "replaced" });
    expect(alert()).toBe(TEXTS.replaced);
  });
});

describe("live-home criterion 3: the end of a start's message", () => {
  async function failed(first = READY) {
    const { call } = await startAndHold(first);
    await call.answer({ failed: true });
    expect(alert()).toBe(TEXTS.startFailed);
  }

  it("stays while the draft and the years offered do not change", async () => {
    await failed();
    await homeUpdate(READY);
    await homeUpdate(home(null, ready(2028, 2027)));
    expect(alert()).toBe(TEXTS.startFailed);
  });

  it.each<[string, DraftState]>([
    ["the years offered", home(null, ready(2027))],
    ["the draft shown", OTHER_DRAWN],
  ])("goes at the first change of %s", async (_, update) => {
    await failed();
    await homeUpdate(update);
    expect(alert()).toBeNull();
    await homeUpdate(READY);
    expect(alert()).toBeNull();
  });

  it("goes at the first pick of the order shown", async () => {
    // 2028 is drawn and shown, and 2027 can still be started.
    await failed(OTHER_DRAWN);
    await homeUpdate(
      home(orderOf({ year: 2028, hasPicks: true }), ready(2027)),
    );
    expect(alert()).toBeNull();
  });

  it("is not shown again when the start goes and comes back", async () => {
    await failed();
    await homeUpdate(MISSING);
    await homeUpdate(READY);
    expect(alert()).toBeNull();
    expect(button(START_2027)).toBeDefined();
  });

  it("is never shown for a start the screen no longer offers", async () => {
    const { call } = await startAndHold();
    await homeUpdate(MISSING);
    await call.answer({ failed: true });
    await homeUpdate(READY);
    expect(alert()).toBeNull();
  });
});

describe("live-home criterion 3: the end of an undo's message", () => {
  async function failed() {
    const { call } = await undoAndHold();
    await call.answer({ problem: "failed" });
    expect(alert()).toBe(TEXTS.undoFailed);
  }

  it("stays while only a name changes", async () => {
    await failed();
    await homeUpdate(home(orderOf({ names: ["Caio", "Ana", "Duda", "Bi"] })));
    expect(alert()).toBe(TEXTS.undoFailed);
  });

  it.each<[string, DraftState]>([
    ["a new draw", drawn(AGAIN)],
    ["the first pick", PICKED],
    ["no order", READY],
  ])("goes at %s, and does not come back", async (_, update) => {
    await failed();
    await homeUpdate(update);
    expect(alert()).toBeNull();
    // A finished page asks again only on a return to the tab.
    await turnTab("hidden");
    await turnTab("visible");
    await answerHome(DRAWN);
    expect(alert()).toBeNull();
  });

  it("shows a message that arrives with its own page, until the next change", async () => {
    const { call, page } = await undoAndHold(drawn(STARTED));
    await call.answer({ problem: "replaced" }, () => page(drawn(AGAIN)));
    expect(alert()).toBe(TEXTS.replaced);
    await homeUpdate(drawn(AGAIN));
    expect(alert()).toBe(TEXTS.replaced);
    await homeUpdate(home(orderOf({ startedAt: AGAIN, hasPicks: true })));
    expect(alert()).toBeNull();
  });
});
