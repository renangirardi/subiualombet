// Criterion 6 of docs/features/extra-round-opening.md on the open draft page: a
// round cancelled or opened reaching a page that follows the draft, over a
// route whose answers are held.
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  TWENTY,
  alert,
  boardOf,
  choose,
  dialog,
  drawLive,
  focused,
  holdAction,
  listen,
  pickAction,
  pickButton,
  openList,
  press,
  requests,
  searchField,
  setUpFakeRoute,
  tick,
  turnLine,
  turnTab,
  update,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

const CLOSED = "Esta rodada extra não está mais aberta.";
const OVER = "O draft terminou: cada um tem seus cinco nomes.";
const FULL = "A rodada extra terminou: cada um tem 6 nomes.";
const NAMES = [...TWENTY, "Jô", "Angela", "Belchior", "Cássia"];
/** Bia's place is 4, and turn 21 is hers. */
const BIA = 4;
const withoutRound = (own = BIA) => boardOf({ picks: TWENTY, own });
const round = (rounds: number, picked = 0, own = BIA) =>
  boardOf({
    picks: NAMES.slice(0, 20 + picked),
    own,
    extraRounds: rounds,
    extraClosed: false,
  });
const searching = () => screen.queryByLabelText("Buscar um nome");

describe("extra-round-opening criterion 6: a round cancelled on an open page", () => {
  it("closes Bia's open list, says why with focus on the turn line, and reads it out", async () => {
    drawLive(round(1));
    await openList();
    expect(searchField()).toBeDefined();
    const heard = listen();
    // The page asks by itself: at most 5 seconds pass.
    await tick(5000);
    expect(requests.length).toBeGreaterThan(0);
    await update(withoutRound());
    expect(searching()).toBeNull();
    expect(dialog()).toBeNull();
    expect(alert()).toBe(CLOSED);
    expect(focused()).toBe(turnLine());
    expect(heard()).toEqual([`A rodada 6 foi cancelada. ${OVER}`]);
  });

  it("leaves an open confirmation, which gets the same message once sent", async () => {
    const view = drawLive(round(1));
    await choose("Tim Maia");
    await update(withoutRound());
    expect(dialog()).not.toBeNull();
    const answer = holdAction(pickAction);
    await press("Confirmar escolha");
    await answer("round_closed", () => view.page(withoutRound()));
    expect(dialog()).toBeNull();
    expect(alert()).toBe(CLOSED);
    expect(focused()).toBe(turnLine());
    expect(pickButton()).toBeNull();
  });

  it("closes the list of turn 25 when round 7 is cancelled", async () => {
    // Turn 25 is Caio's, whose place is 1.
    drawLive(round(2, 4, 1));
    await openList();
    const heard = listen();
    await update(round(1, 4, 1));
    expect(searching()).toBeNull();
    expect(alert()).toBe(CLOSED);
    expect(heard()).toEqual([`A rodada 7 foi cancelada. ${FULL}`]);
  });

  it("keeps Bia's open list when a later round, not hers yet, is cancelled", async () => {
    drawLive(round(2));
    await openList();
    await update(round(1));
    expect(searchField()).toBeDefined();
    expect(alert()).toBeNull();
  });
});

describe("extra-round-opening criterion 6: a round opened", () => {
  it("is read out, then the turn, on a page that is asking, with nothing over it", async () => {
    drawLive(round(1, 0, 2));
    const heard = listen();
    await update(round(2, 0, 2));
    expect(heard()).toEqual(["A rodada 7 foi aberta. Agora é a vez de: Bia."]);
    expect(dialog()).toBeNull();
  });

  it("shows on coming back to its tab, on a page with no turn pending", async () => {
    drawLive(withoutRound());
    await tick(10_000);
    expect(requests).toHaveLength(0);
    const heard = listen();
    await turnTab("hidden");
    await turnTab("visible");
    await update(round(1));
    expect(turnLine()!.textContent).toContain("É a sua vez!");
    expect(pickButton()).not.toBeNull();
    expect(heard()).toEqual(["A rodada 6 foi aberta. É a sua vez!"]);
    expect(dialog()).toBeNull();
  });
});
