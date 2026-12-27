// Criterion 3 of docs/features/pick-announcement.md, and a call left on its
// way after 10 seconds.
import { describe, expect, it } from "vitest";
import { dialogs, passAnswering, shown } from "@/testing/announcement.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  TEXTS,
  alert,
  boardOf,
  button,
  choose,
  correctAction,
  correctionField,
  dialog,
  drawLive,
  focused,
  holdAction,
  newName,
  onScreen,
  openCorrection,
  openList,
  pickAction,
  press,
  savedName,
  setUpFakeRoute,
  turnLine,
  type,
  update,
} from "@/testing/liveDraft.harness";
import { register } from "@/testing/pickList.harness";

setUpFakeDialog();
setUpFakeRoute();

// Caio looks, with turns 1, 8 and 9.
const one = { picks: ["Pelé"] };
const two = { picks: ["Pelé", "Zico"] };
const three = { picks: ["Pelé", "Zico", "Elis"] };
const theOthers = [
  "Novas escolhas:",
  "Ana escolheu: Zico",
  "Duda escolheu: Elis",
  "Agora é a vez de: Bia.",
];

/** Two picks by others, one update after the other. */
async function othersPick() {
  await update(boardOf(two));
  await update(boardOf(three));
}

/** Caio's page, with one saved pick and its correction's list open. */
async function correcting() {
  const view = drawLive(boardOf(one));
  await openCorrection("Pelé");
  return view;
}

describe("pick-announcement criterion 3: it waits", () => {
  it("leaves the correction's list, its text and focus, then announces on 'Voltar'", async () => {
    await correcting();
    type(correctionField(), "Ed");
    correctionField().focus();
    const open = dialog();
    await othersPick();
    expect(dialog()).toBe(open);
    expect(dialogs()).toBe(1);
    expect(correctionField().value).toBe("Ed");
    expect(focused()).toBe(correctionField());
    await press("Voltar");
    expect(shown()).toEqual(theOthers);
    expect(dialogs()).toBe(1);
  });

  it("opens none as the list gives way to the confirmation", async () => {
    register("Edson");
    await correcting();
    await othersPick();
    type(correctionField(), "Edson");
    await press("Edson");
    expect(newName()).toBe("Edson");
    expect(dialogs()).toBe(1);
    await press("Voltar");
    expect(shown()).toEqual(theOthers);
  });

  it("leaves the correction's confirmation and its message, then announces on 'Voltar'", async () => {
    drawLive(boardOf(one));
    await openCorrection("Pelé", "Edson");
    const answer = holdAction(correctAction);
    await press("Salvar correção");
    await answer("failed");
    const [open, held] = [dialog(), focused()];
    await othersPick();
    expect(dialog()).toBe(open);
    expect(dialogs()).toBe(1);
    expect([savedName(), newName()]).toEqual(["Pelé", "Edson"]);
    expect(alert()).toBe(TEXTS.correctionFailed);
    expect(focused()).toBe(held);
    await press("Voltar");
    expect(shown()).toEqual(theOthers);
  });

  it("announces all that waited when the correction is saved", async () => {
    const view = drawLive(boardOf(one));
    await openCorrection("Pelé", "Edson");
    await othersPick();
    const answer = holdAction(correctAction);
    await press("Salvar correção");
    const after = boardOf({ picks: ["Edson", "Zico", "Elis"] });
    await answer(null, () => view.page(after));
    expect(shown()).toEqual(theOthers);
    expect(dialogs()).toBe(1);
  });

  // The turn was saved on his other device; the confirmation stays.
  it("leaves the pick's confirmation and its focus, then announces on 'Voltar'", async () => {
    drawLive(boardOf());
    await choose("Gal");
    const [open, held] = [dialog(), focused()];
    await update(boardOf(one));
    await update(boardOf(two));
    expect(dialog()).toBe(open);
    expect(dialogs()).toBe(1);
    expect(onScreen("Gal")).not.toBeNull();
    expect(focused()).toBe(held);
    await press("Voltar");
    expect(shown()).toEqual(["Ana escolheu: Zico", "Agora é a vez de: Duda."]);
  });

  it("announces what waited when the pick is saved", async () => {
    const view = drawLive(boardOf());
    await choose("Gal");
    await update(boardOf(two));
    const answer = holdAction(pickAction);
    await press("Confirmar escolha");
    expect(dialogs()).toBe(1);
    await answer("turn_over", () => view.page(boardOf(three)));
    expect(shown()).toEqual(theOthers);
    expect(dialogs()).toBe(1);
  });

  it("closes the pick list when its turn is saved elsewhere, then announces", async () => {
    drawLive(boardOf());
    await openList();
    await update(boardOf(two));
    expect(shown()).toEqual(["Ana escolheu: Zico", "Agora é a vez de: Duda."]);
    expect(dialogs()).toBe(1);
    expect(onScreen(TEXTS.turnOver)).not.toBeNull();
    // Where the list, closing just before, put the focus.
    await press("Continuar");
    expect(focused()).toBe(turnLine());
  });
});

describe("pick-announcement: a call left on its way after 10 seconds", () => {
  it("announces once its dialog is left; a late answer to a pick leaves it open and focused", async () => {
    drawLive(boardOf());
    await choose("Gal");
    const answer = holdAction(pickAction);
    await press("Confirmar escolha");
    await passAnswering(10_000, boardOf(two));
    // The way back opens again, and the friend takes it.
    await press("Voltar");
    const open = dialog();
    expect(shown()).toEqual(["Ana escolheu: Zico", "Agora é a vez de: Duda."]);
    await answer("turn_over");
    expect(dialog()).toBe(open);
    expect(dialogs()).toBe(1);
    expect(focused()).toBe(button("Continuar"));
    expect(onScreen(TEXTS.turnOver)).not.toBeNull();
    await press("Continuar");
    expect(focused()).toBe(turnLine());
  });

  it("announces once its dialog is left; a late answer to a correction leaves it open and focused", async () => {
    drawLive(boardOf(one));
    await openCorrection("Pelé", "Edson");
    const answer = holdAction(correctAction);
    await press("Salvar correção");
    await passAnswering(10_000, boardOf(two));
    // The way back opens again, and the friend takes it.
    await press("Voltar");
    const open = dialog();
    expect(shown()).toEqual(["Ana escolheu: Zico", "Agora é a vez de: Duda."]);
    await answer("failed");
    expect(dialog()).toBe(open);
    expect(focused()).toBe(button("Continuar"));
    expect(onScreen(TEXTS.correctionFailed)).not.toBeNull();
  });
});
