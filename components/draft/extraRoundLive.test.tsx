// docs/features/extra-round.md on the open draft page: a pick of an extra round
// reaching other pages (criterion 3), the two new refusals (criteria 4 and 6)
// and the end of the year (criterion 6), over a route whose answers are held.
import { act, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Shown } from "@/lib/draft/liveBoard";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  TEXTS,
  TWENTY,
  alert,
  boardOf,
  choose,
  dialog,
  drawLive,
  focused,
  holdAction,
  onTheWay,
  openCorrection,
  pickAction,
  correctAction,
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

const CLOSED = "O ano acabou, e a rodada extra foi encerrada.";
const FULL = "A rodada extra terminou: cada um tem 6 nomes.";
const NAMES = [...TWENTY, "Jô", "Angela", "Belchior", "Cássia"];
/** Round 6 with this many of its turns picked, for the friend in this place. */
const six = (picked: number, own = 4, extraClosed = false) =>
  boardOf({
    picks: NAMES.slice(0, 20 + picked),
    own,
    extraRounds: 1,
    extraClosed,
  });

describe("extra-round criterion 3: the other open pages", () => {
  it("announces Bia's pick of turn 21 to Duda and Ana with no reload", async () => {
    const duda = drawLive(six(0, 3));
    const ana = drawLive(six(0, 2));
    await tick(2000);
    const [first, second] = onTheWay();
    await act(async () => {
      first.answer(six(1, 3));
      second.answer(six(1, 2));
    });
    const announced = (page: typeof duda) =>
      page.container.querySelector("dialog[open]")!.textContent;
    expect(announced(duda)).toContain("Jô");
    expect(announced(duda)).toContain("Agora é a sua vez!");
    expect(announced(ana)).toContain("Jô");
    expect(announced(ana)).toContain("Agora é a vez de: Duda");
    expect(
      within(duda.container).getByRole("heading", {
        level: 2,
        name: "Rodada 6",
      }),
    ).toBeDefined();
  });

  it("tells the last pick of the round, then stops asking", async () => {
    drawLive(six(3, 2));
    await update(six(4, 2));
    expect(dialog()!.textContent).toContain(FULL);
    await press("Continuar");
    expect(turnLine()!.textContent).toBe(FULL);
    const asked = requests.length;
    await tick(60_000);
    expect(requests).toHaveLength(asked);
  });

  it("does not ask with 20 picks until the tab comes back and finds the round", async () => {
    drawLive(boardOf({ picks: TWENTY, own: 4 }));
    await tick(10_000);
    expect(requests).toHaveLength(0);
    await turnTab("hidden");
    await turnTab("visible");
    await update(six(0));
    expect(turnLine()!.textContent).toContain("É a sua vez!");
    const asked = requests.length;
    await tick(2000);
    expect(requests.length).toBeGreaterThan(asked);
  });
});

describe("extra-round criteria 4 and 6: the refusals of a pick", () => {
  async function refused(
    problem: "already_dead" | "round_closed",
    after: Shown,
  ) {
    const view = drawLive(six(0));
    await choose("Tim Maia");
    const answer = holdAction(pickAction);
    await press("Confirmar escolha");
    await answer(problem, () => view.page(after));
    expect(dialog()).toBeNull();
  }

  it("says that the person is outside the lists, with focus on the pick button", async () => {
    await refused("already_dead", six(0));
    expect(alert()).toBe(
      "Esta pessoa já está em “Fora das listas”. Escolha outro nome.",
    );
    expect(focused()).toBe(pickButton());
    await update(six(0));
    expect(alert()).not.toBeNull();
  });

  it("says that the round is no longer open, with focus on the turn line", async () => {
    await refused("round_closed", six(0, 4, true));
    expect(alert()).toBe("Esta rodada extra não está mais aberta.");
    expect(focused()).toBe(turnLine());
    expect(turnLine()!.textContent).toBe(CLOSED);
    expect(pickButton()).toBeNull();
  });
});

describe("extra-round criterion 4: a correction into a dead name", () => {
  it("keeps the dialog open and says where to check", async () => {
    drawLive(six(1));
    await openCorrection("Jô", "Tim Maia");
    const answer = holdAction(correctAction);
    await press("Salvar correção");
    await answer("already_dead");
    expect(dialog()).not.toBeNull();
    expect(alert()).toBe(
      "Esta pessoa já está em “Fora das listas”. Confira lá antes de corrigir.",
    );
    expect(alert()).not.toBe(TEXTS.correctionFailed);
  });
});

describe("extra-round criterion 6: the year ends on an open page", () => {
  it("follows with no reload, takes the button away and stops asking", async () => {
    drawLive(six(1, 3));
    expect(pickButton()).not.toBeNull();
    await update(six(1, 3, true));
    expect(turnLine()!.textContent).toBe(CLOSED);
    expect(pickButton()).toBeNull();
    const asked = requests.length;
    await tick(60_000);
    expect(requests).toHaveLength(asked);
  });
});

describe("extra-round criterion 6: accessibility of the draft page", () => {
  it("has no violations with the example, turn 26 pending", async () => {
    const { container } = drawLive(
      boardOf({
        picks: [...NAMES, "Milton"],
        own: 2,
        extraRounds: 2,
        extraClosed: false,
      }),
    );
    expect(pickButton()).not.toBeNull();
    // axe waits on real timers.
    vi.useRealTimers();
    await expectNoA11yViolations(container);
  });
});
