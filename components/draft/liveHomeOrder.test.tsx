// docs/features/live-home.md, criterion 4: never backwards. Rule 1 and each row
// of "Which state wins", forced by holding the answers of the route and of the
// actions.
import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DraftState } from "@/lib/draft/draftState";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  DRAWN,
  PICKED,
  READY,
  START_2027,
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
  waiting,
} from "@/testing/liveHome.harness";
import {
  AGAIN,
  STARTED,
  button,
  last,
  onTheWay,
  press,
  queryButton,
  requests,
  tick,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpLiveHome();

const LATER = home(
  orderOf({ startedAt: AGAIN, names: ["Bia", "A", "B", "C"] }),
);
const EARLIER = home(
  orderOf({ startedAt: STARTED, names: ["Caio", "A", "B", "C"] }),
);
const FIRST_NAMES = () =>
  screen.getAllByRole("listitem").map((item) => item.textContent);
const firstName = () => FIRST_NAMES()[0];
const orderTitle = () =>
  screen.queryByRole("heading", { name: /^Ordem do draft/ })?.textContent;

/**
 * An undo of the order first shown, held while an update shows `update`, and
 * then answered with the server's `page`.
 */
async function crossed(update: DraftState, page: DraftState) {
  const view = drawHome(DRAWN);
  const call = holdUndo();
  await press(UNDO_2027);
  await press("Sim, desfazer");
  await homeUpdate(update);
  const asked = requests.length;
  await call.answer({ problem: null }, () => view.page(page));
  return { ...view, askedAtOnce: requests.length - asked };
}

describe("live-home criterion 4: orders of one year, different moments", () => {
  it("keeps the later draft of the update over an older page", async () => {
    const view = await crossed(LATER, EARLIER);
    expect(firstName()).toContain("Bia");
    expect(view.askedAtOnce).toBe(0);
  });

  it("takes the page whose draft is the later one", async () => {
    await crossed(EARLIER, LATER);
    expect(firstName()).toContain("Bia");
  });

  it("keeps the whole state of the later draft, its start included", async () => {
    const later = home(LATER.order, ready(2028));
    await crossed(later, home(EARLIER.order, waiting(1)));
    expect(button("Sortear a ordem de 2028")).toBeDefined();
    expect(screen.queryByText("Falta 1 amigo.")).toBeNull();
  });
});

describe("live-home criterion 4: the same draft, one with a pick", () => {
  it("keeps the first pick of the update over an older page", async () => {
    const view = await crossed(PICKED, DRAWN);
    expect(queryButton(UNDO_2027)).toBeNull();
    expect(view.askedAtOnce).toBe(0);
  });

  it("takes the page that has the pick", async () => {
    await crossed(home(orderOf(), ready(2028)), PICKED);
    expect(queryButton(UNDO_2027)).toBeNull();
    expect(queryButton("Sortear a ordem de 2028")).toBeNull();
  });
});

describe("live-home criterion 4: anything else takes the page and asks at once", () => {
  it.each<[string, DraftState, DraftState, string | undefined]>([
    ["the page has no order", PICKED, READY, undefined],
    ["the update has no order", READY, DRAWN, "Ordem do draft de 2027"],
    [
      "the orders are of different years",
      home(orderOf({ year: 2028, hasPicks: true }), ready(2027)),
      DRAWN,
      "Ordem do draft de 2027",
    ],
    [
      "the same draft differs in a name only",
      home(orderOf({ names: ["Duda", "A", "B", "C"] })),
      DRAWN,
      "Ordem do draft de 2027",
    ],
    ["both are equal", DRAWN, DRAWN, "Ordem do draft de 2027"],
  ])("when %s", async (_, update, page, title) => {
    const view = await crossed(update, page);
    expect(orderTitle()).toBe(title);
    if (page === DRAWN) expect(firstName()).toContain("Caio");
    // Leaving a finished page may abandon the first for a second one.
    expect(view.askedAtOnce).toBeGreaterThan(0);
    expect(onTheWay()).toHaveLength(1);
  });

  it("takes an older page as it is when no update crossed the call", async () => {
    const view = drawHome(LATER);
    const call = holdUndo();
    await press("Desfazer o sorteio de 2027");
    await press("Sim, desfazer");
    await call.answer({ problem: null }, () => view.page(EARLIER));
    expect(firstName()).toContain("Caio");
    expect(requests).toHaveLength(0);
  });
});

describe("live-home criterion 4: a start and its page", () => {
  it("keeps a first pick shown by an update when the start's older page arrives", async () => {
    const view = drawHome(READY);
    const call = holdStart();
    await press(START_2027);
    await press("Confirmar sorteio");
    await homeUpdate(PICKED);
    await call.answer({ failed: false }, () => view.page(DRAWN));
    expect(queryButton(UNDO_2027)).toBeNull();
    await tick(60_000);
    expect(queryButton(UNDO_2027)).toBeNull();
  });
});

describe("live-home criterion 4: an update that left before the page", () => {
  it("is dropped, and another request leaves at once", async () => {
    const view = drawHome(READY);
    await tick(2000);
    const stale = last();
    const call = holdStart();
    await press(START_2027);
    await press("Confirmar sorteio");
    await call.answer({ failed: false }, () => view.page(DRAWN));
    expect(requests).toHaveLength(1);
    await act(async () => stale.respond(200, { draft: READY }));
    expect(orderTitle()).toBe("Ordem do draft de 2027");
    expect(queryButton(START_2027)).toBeNull();
    expect(requests).toHaveLength(2);
    await answerHome(PICKED);
    expect(queryButton(UNDO_2027)).toBeNull();
  });

  it("is dropped even when the page leaves nothing else to ask", async () => {
    const view = drawHome(DRAWN);
    await tick(2000);
    const stale = last();
    view.page(PICKED);
    await act(async () => stale.respond(200, { draft: READY }));
    expect(orderTitle()).toBe("Ordem do draft de 2027");
    expect(queryButton(START_2027)).toBeNull();
    // Over now, but the dropped update is owed.
    expect(requests).toHaveLength(2);
    await answerHome(PICKED);
    await tick(60_000);
    expect(requests).toHaveLength(2);
  });
});
