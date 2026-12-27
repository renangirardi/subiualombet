// Criterion 6 of docs/features/live-draft-room.md: what is read out, once each,
// in the hidden `status` element.
import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Shown } from "@/lib/draft/liveBoard";
import { textOf } from "@/testing/announcement.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  ORDER,
  TEXTS,
  TWENTY,
  announcer,
  answerNow,
  boardOf,
  choose,
  correctAction,
  correctionField,
  dialog,
  drawLive,
  holdAction,
  listen,
  openCorrection,
  pickAction,
  press,
  tick,
  turnTab,
  type,
  update,
  setUpFakeRoute,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

const MINUTE = 60_000;
/** Duda's board: she is third, so her first turn is 3. */
const duda = (options: Parameters<typeof boardOf>[0] = {}) =>
  boardOf({ own: 3, ...options });

/** What `status` says, or what the announcement's dialog shows. */
type Row = [string, Shown, Shown, string | { dialog: string }];

/** The whole text of the open dialog, without its button's. */
const shownInDialog = () => {
  const box = dialog();
  return box ? textOf(box).replace(/Continuar$/, "") : null;
};
const rows: Row[] = [
  [
    "one new pick",
    duda(),
    duda({ picks: ["Pelé"] }),
    { dialog: "Caio escolheu: PeléAgora é a vez de: Ana." },
  ],
  [
    "a pick that brings one's turn",
    duda({ picks: ["Pelé"] }),
    duda({ picks: ["Pelé", "Zico"] }),
    { dialog: "Ana escolheu: ZicoAgora é a sua vez!" },
  ],
  [
    "several picks at once",
    duda(),
    duda({ picks: ["a", "b", "c"] }),
    {
      dialog:
        "Novas escolhas:Caio escolheu: aAna escolheu: bAgora é a vez de: Bia.",
    },
  ],
  [
    "the last pick",
    duda({ picks: TWENTY.slice(0, 19) }),
    duda({ picks: TWENTY }),
    {
      dialog:
        "Bia escolheu: Nome 20O draft terminou: cada um tem seus cinco nomes.",
    },
  ],
  [
    "a draw on a page with no draft",
    null,
    duda(),
    "A ordem de 2027 foi sorteada. Quem começa: Caio.",
  ],
  [
    "another draw in place of the one shown",
    duda(),
    duda({ startedAt: AGAIN }),
    "Um novo sorteio de 2027 foi feito. Quem começa: Caio.",
  ],
  [
    "another draw that already has picks",
    duda(),
    duda({ startedAt: AGAIN, picks: ["a", "b"] }),
    "Um novo sorteio de 2027 foi feito. É a sua vez!",
  ],
  [
    "a draw that brings one's turn",
    null,
    boardOf(),
    "A ordem de 2027 foi sorteada. É a sua vez!",
  ],
  [
    "an undone draft",
    duda(),
    null,
    "O sorteio foi desfeito. Não há ordem sorteada para 2027.",
  ],
  [
    "a friend with no name",
    duda({ names: ["", "Ana", "Duda", "Bia"] }),
    duda({ names: ["", "Ana", "Duda", "Bia"], picks: ["Pelé"] }),
    { dialog: "Amigo sem nome escolheu: PeléAgora é a vez de: Ana." },
  ],
  [
    "a name with markup",
    duda(),
    duda({ picks: ["<b>x</b>"] }),
    { dialog: "Caio escolheu: <b>x</b>Agora é a vez de: Ana." },
  ],
];

describe("live-draft-room criterion 6: each row of the announcements", () => {
  it.each(rows)("says %s, once", async (_, before, after, said) => {
    drawLive(before);
    const heard = listen();
    await update(after);
    // The same content again, by two returns to the tab.
    for (let again = 0; again < 2; again += 1) {
      await turnTab("visible");
      await answerNow(after);
    }
    const inDialog = typeof said === "string" ? null : said.dialog;
    const inStatus = typeof said === "string" ? said : "";
    expect(shownInDialog()).toBe(inDialog);
    expect(heard()).toEqual(inStatus ? [inStatus] : []);
    expect(announcer().textContent).toBe(inStatus);
    expect(document.querySelector("b")).toBeNull();
  });

  it.each([
    ["a correction", duda({ picks: ["Pele"] }), duda({ picks: ["Pelé"] })],
    [
      "a friend's new name",
      duda(),
      duda({ names: ["Caio S.", ...ORDER.slice(1)] }),
    ],
    ["another friend on this browser", duda(), boardOf({ own: 2 })],
    ["the same content", duda(), duda()],
    ["no draft still", null, null],
  ])("says nothing for %s", async (_, before, after) => {
    drawLive(before);
    const heard = listen();
    await update(after);
    expect(heard()).toEqual([]);
    expect(announcer().textContent).toBe("");
  });

  it("says each notice as it appears, and that the connection came back", async () => {
    drawLive(duda());
    const heard = listen();
    await tick(6000);
    expect(heard()).toEqual([TEXTS.disconnected]);
    await update(duda());
    expect(heard()).toEqual([TEXTS.disconnected, TEXTS.reconnected]);
    await tick(30 * MINUTE);
    expect(heard().at(-1)).toBe(TEXTS.paused);
    expect(heard().filter((each) => each === TEXTS.paused)).toHaveLength(1);
  });

  it("says an equal sentence again when it happens again", async () => {
    drawLive(duda());
    const heard = listen();
    for (let round = 0; round < 2; round += 1) {
      await tick(6000);
      await update(duda());
    }
    expect(heard().filter((each) => each === TEXTS.reconnected)).toHaveLength(
      2,
    );
  });

  it("says nothing more when a resume clears the pause", async () => {
    drawLive(duda());
    await tick(30 * MINUTE);
    const heard = listen();
    await press(TEXTS.resume);
    await update(duda());
    expect(heard()).toEqual([]);
    expect(announcer().textContent).toBe("");
  });

  it("says what a return to the tab found", async () => {
    drawLive(duda());
    const heard = listen();
    await turnTab("hidden");
    await tick(MINUTE);
    await turnTab("visible");
    await update(duda({ picks: ["a", "b"] }));
    expect(shownInDialog()).toBe(
      "Novas escolhas:Caio escolheu: aAna escolheu: bAgora é a sua vez!",
    );
    expect(heard()).toEqual([]);
  });

  it("says once in Strict Mode too", async () => {
    drawLive(duda(), { strict: true });
    const heard = listen();
    await update(duda({ picks: ["Pelé"] }));
    expect(shownInDialog()).toBe("Caio escolheu: PeléAgora é a vez de: Ana.");
    expect(heard()).toEqual([]);
  });

  it("keeps one `status` element, outside the board, as the board comes and goes", async () => {
    drawLive(duda());
    const element = announcer();
    await update(null);
    await update(duda({ startedAt: AGAIN }));
    expect(announcer()).toBe(element);
    expect(screen.getAllByRole("status")).toEqual([element]);
  });
});

describe("live-draft-room criterion 6: one's own saves", () => {
  async function pickPele(view: ReturnType<typeof drawLive>, after: Shown) {
    await choose("Pelé");
    const answer = holdAction(pickAction);
    await press("Confirmar escolha");
    await answer(null, () => view.page(after));
  }

  it("does not announce what was saved on this page", async () => {
    const view = drawLive(boardOf());
    const heard = listen();
    await pickPele(view, boardOf({ picks: ["Pelé"] }));
    await update(boardOf({ picks: ["Pelé"] }));
    expect(heard()).toEqual([]);
  });

  it("announces and counts the others' picks that arrive with one's own", async () => {
    const view = drawLive(boardOf());
    const heard = listen();
    await pickPele(view, boardOf({ picks: ["Pelé", "Zico", "Elis"] }));
    expect(shownInDialog()).toBe(
      "Novas escolhas:Ana escolheu: ZicoDuda escolheu: ElisAgora é a vez de: Bia.",
    );
    expect(heard()).toEqual([]);
  });

  it("says one's own pick from another device", async () => {
    drawLive(boardOf());
    const heard = listen();
    await update(boardOf({ picks: ["Pelé"] }));
    expect(heard()).toEqual(["Caio escolheu Pelé. Agora é a vez de: Ana."]);
  });

  it("does not announce a correction saved here", async () => {
    const view = drawLive(boardOf({ picks: ["Pele"] }));
    const heard = listen();
    await openCorrection("Pele", "Pelé");
    const answer = holdAction(correctAction);
    await press("Salvar correção");
    await answer(null, () => view.page(boardOf({ picks: ["Pelé"] })));
    expect(heard()).toEqual([]);
  });
});

describe("live-draft-room criterion 6: with a dialog open", () => {
  const two = duda({ own: 1, picks: ["Pelé", "Zico", "Elis"] });

  it("says nothing under the pick's confirmation, and one sentence for both picks at its close", async () => {
    drawLive(boardOf());
    await choose("Gal");
    const heard = listen();
    await update(boardOf({ picks: ["Pelé"] }));
    await update(boardOf({ picks: ["Pelé", "Zico"] }));
    expect(heard()).toEqual([]);
    await press("Voltar");
    expect(shownInDialog()).toBe("Ana escolheu: ZicoAgora é a vez de: Duda.");
    expect(heard()).toEqual([]);
  });

  it("says nothing under the correction's dialog, and one sentence at its close", async () => {
    drawLive(boardOf({ picks: ["Pelé"] }));
    await openCorrection("Pelé");
    const heard = listen();
    await update(boardOf({ picks: ["Pelé", "Zico"] }));
    await update(two);
    await tick(31 * MINUTE);
    expect(heard()).toEqual([]);
    await press("Voltar");
    expect(shownInDialog()).toBe(
      "Novas escolhas:Ana escolheu: ZicoDuda escolheu: ElisAgora é a vez de: Bia.",
    );
    expect(heard()).toEqual([]);
    await press("Continuar");
    expect(heard()).toEqual([TEXTS.paused]);
  });

  it("says nothing of a notice that came and went under the dialog", async () => {
    drawLive(boardOf({ picks: ["Pelé"] }));
    await openCorrection("Pelé");
    const heard = listen();
    await tick(6000);
    await update(boardOf({ picks: ["Pelé"] }));
    await press("Voltar");
    expect(heard()).toEqual([]);
  });

  it("says that the draft was undone when that closes the correction's dialog", async () => {
    drawLive(boardOf({ picks: ["Pelé"] }));
    await openCorrection("Pelé");
    type(correctionField(), "Pele");
    const heard = listen();
    await update(null);
    expect(heard()).toEqual([
      "O sorteio foi desfeito. Não há ordem sorteada para 2027.",
    ]);
    await act(async () => {});
  });
});
