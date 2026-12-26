// Criteria 1 and 2 of docs/features/pick-announcement.md.
import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { dialogs, duda, shown } from "@/testing/announcement.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  TEXTS,
  TWENTY,
  answerNow,
  boardOf,
  choose,
  dialog,
  drawLive,
  holdAction,
  pickAction,
  press,
  requests,
  setUpFakeRoute,
  tick,
  turnTab,
  update,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

const MINUTE = 60_000;
const escape = async () => {
  fireEvent(dialog()!, new Event("cancel", { cancelable: true }));
  await tick(0);
};
const pele = { picks: ["Pelé"] };

describe("pick-announcement criterion 1: the others see it", () => {
  it.each([
    ["Duda's", 3, "Agora é a vez de: Ana."],
    ["Ana's", 2, "Agora é a sua vez!"],
  ])("opens a dialog with Caio's pick on %s page", async (_, own, turn) => {
    drawLive(boardOf({ own }));
    await update(boardOf({ own, ...pele }));
    expect(shown()).toEqual(["Caio escolheu: Pelé", turn]);
    expect(dialogs()).toBe(1);
  });

  it("opens none on the page where Caio saved it", async () => {
    const view = drawLive(boardOf());
    await choose("Pelé");
    const answer = holdAction(pickAction);
    await press("Confirmar escolha");
    await answer(null, () => view.page(boardOf(pele)));
    await update(boardOf(pele));
    expect(dialog()).toBeNull();
  });

  it("opens none on Caio's other device", async () => {
    drawLive(boardOf());
    await update(boardOf(pele));
    expect(dialog()).toBeNull();
  });

  it("gives pick 20 with the end of the draft", async () => {
    drawLive(duda({ picks: TWENTY.slice(0, 19) }));
    await update(duda({ picks: TWENTY }));
    expect(shown()).toEqual([
      "Bia escolheu: Nome 20",
      "O draft terminou: cada um tem seus cinco nomes.",
    ]);
  });

  it.each([
    ["'Continuar'", () => press("Continuar")],
    ["Escape", escape],
  ])("closes by %s, and the same content does not reopen", async (_, close) => {
    drawLive(duda());
    await update(duda(pele));
    await close();
    expect(dialog()).toBeNull();
    await update(duda(pele));
    await turnTab("visible");
    await answerNow(duda(pele));
    expect(dialogs()).toBe(0);
  });

  it("lists only what is new the next time", async () => {
    drawLive(duda());
    await update(duda(pele));
    await press("Continuar");
    await update(duda({ picks: ["Pelé", "Zico"] }));
    expect(shown()).toEqual(["Ana escolheu: Zico", "Agora é a sua vez!"]);
  });

  it("never closes with time, and sends nothing", async () => {
    drawLive(duda());
    await update(duda(pele));
    await tick(60 * MINUTE);
    expect(shown()[0]).toBe("Caio escolheu: Pelé");
    const asked = requests.length;
    await press("Continuar");
    expect(requests).toHaveLength(asked);
    expect(requests.every((each) => !each.init.body)).toBe(true);
    expect(pickAction).not.toHaveBeenCalled();
  });
});

const both = { picks: ["a", "b", "c"] };
const bothShown = [
  "Novas escolhas:",
  "Caio escolheu: a",
  "Ana escolheu: b",
  "Agora é a vez de: Bia.",
];

describe("pick-announcement criterion 2: what is new", () => {
  it("opens nothing on loading a page with 3 picks, nor on its updates", async () => {
    drawLive(duda(both));
    await update(duda(both));
    expect(dialogs()).toBe(0);
  });

  it("lists Caio's and Ana's, not Duda's own, from 0 to 3 picks at once", async () => {
    drawLive(duda());
    await update(duda(both));
    expect(shown()).toEqual(bothShown);
  });

  it("lists the picks found on return to a hidden tab", async () => {
    drawLive(duda());
    await turnTab("hidden");
    await tick(MINUTE);
    expect(dialog()).toBeNull();
    await turnTab("visible");
    await answerNow(duda(both));
    expect(shown()).toEqual(bothShown);
  });

  it("lists the picks found after a pause", async () => {
    drawLive(duda());
    await tick(30 * MINUTE);
    await press(TEXTS.resume);
    await update(duda(both));
    expect(shown()).toEqual(bothShown);
  });

  it("lists the picks found after a disconnection", async () => {
    drawLive(duda());
    await tick(6000);
    await update(duda(both));
    expect(shown()).toEqual(bothShown);
  });

  it.each([
    ["a draw", null],
    ["a new draw", duda(pele)],
  ])("opens nothing for %s with picks, which count as told", async (_, was) => {
    drawLive(was);
    const drawn = { startedAt: AGAIN, picks: ["a", "b"] };
    await update(duda(drawn));
    expect(dialogs()).toBe(0);
    await update(duda({ ...drawn, picks: ["a", "b", "c", "d"] }));
    expect(shown()).toEqual(["Bia escolheu: d", "Agora é a vez de: Bia."]);
  });

  it("tells someone who is not a player of all four friends' picks", async () => {
    drawLive(boardOf({ own: null }));
    await update(boardOf({ own: null, picks: ["a", "b", "c", "d"] }));
    expect(shown().slice(1, -1)).toEqual([
      "Caio escolheu: a",
      "Ana escolheu: b",
      "Duda escolheu: c",
      "Bia escolheu: d",
    ]);
  });

  // Edge case "The browser's back button shows an old page".
  it("announces what an old page was missing with its first update", async () => {
    drawLive(duda(pele));
    await update(duda(both));
    expect(shown()).toEqual(["Ana escolheu: b", "Agora é a vez de: Bia."]);
  });

  it("tells again a turn deleted by hand and saved again", async () => {
    drawLive(duda(pele));
    await update(duda());
    await update(duda({ picks: ["Gal"] }));
    expect(shown()).toEqual(["Caio escolheu: Gal", "Agora é a vez de: Ana."]);
  });
});
