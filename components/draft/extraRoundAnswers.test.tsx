// What the year page says and where the focus goes after each answer to an
// opening or a cancelling (docs/features/extra-round-opening.md, criteria 4 and
// 6), and what waits while one is on its way.
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  alerts,
  button,
  dialog,
  heading,
  press,
  queryButton,
  TEXTS,
} from "@/testing/deathRoom.harness";
import { NEWER } from "@/testing/captainRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  OFFER,
  OPEN,
  cancelCall,
  deathCall,
  drawRounds,
  holdCall,
  openCall,
  setUpRoundRoom,
  title,
  viewWith,
} from "@/testing/roundRoom.harness";

setUpFakeDialog();
setUpRoundRoom();

const OPEN_FAILED = "Não foi possível abrir a rodada. Tente novamente.";
const CANCEL_FAILED = "Não foi possível cancelar a rodada. Tente novamente.";
const EXPIRED = "O prazo de janeiro já acabou.";
const HAD_POINTS =
  "Uma morte de janeiro foi registrada, então o mês teve pontos.";
const CHANGED = "As rodadas extras mudaram. Confira abaixo antes de cancelar.";
const HAS_PICKS = "A rodada já tem uma escolha e não pode mais ser cancelada.";
const CLOSED = "Esta rodada extra não está mais aberta.";
const CANCELLED = "Rodada 6 cancelada.";

const focused = () => document.activeElement;

async function ask(opener: string, confirm: string) {
  await press(button(opener));
  await press(button(confirm));
}
const open = () => ask("Abrir a rodada 6", "Sim, abrir");
const cancel = () => ask("Cancelar a rodada 6", "Sim, cancelar");

describe("extra-round-opening: after an opening", () => {
  it("shows the round with no message, and focuses the section's heading", async () => {
    const view = drawRounds();
    const answer = holdCall(openCall);
    await open();
    await answer(null, () => view.page(viewWith({ open: OPEN })));
    expect(dialog()).toBeNull();
    expect(alerts()).toEqual([]);
    expect(button("Cancelar a rodada 6")).toBeDefined();
    expect(focused()).toBe(title());
  });

  it("says that it failed, with focus on the button used", async () => {
    drawRounds();
    const answer = holdCall(openCall);
    await open();
    await answer("failed");
    expect(alerts()).toEqual([OPEN_FAILED]);
    expect(focused()).toBe(button("Abrir a rodada 6"));
  });

  it("says that it failed when the call never reaches the server", async () => {
    drawRounds();
    openCall.mockRejectedValueOnce(new Error("offline"));
    await open();
    expect(alerts()).toEqual([OPEN_FAILED]);
  });

  it.each([
    ["expired", EXPIRED],
    ["had_points", HAD_POINTS],
  ])(
    "keeps the section for the message of %s, with focus on its heading",
    async (problem, message) => {
      const view = drawRounds();
      const answer = holdCall(openCall);
      await open();
      await answer(problem, () => view.page(viewWith()));
      expect(alerts()).toEqual([message]);
      expect(queryButton("Abrir a rodada 6")).toBeNull();
      expect(focused()).toBe(title());
    },
  );

  it("drops the message of had_points once the month is offered again", async () => {
    const view = drawRounds();
    const answer = holdCall(openCall);
    await open();
    await answer("had_points", () => view.page(viewWith()));
    expect(alerts()).toEqual([HAD_POINTS]);
    // The death was undone on this page.
    view.page(viewWith({ offer: OFFER }));
    expect(alerts()).toEqual([]);
    expect(button("Abrir a rodada 6")).toBeDefined();
  });

  it("forgets the message when the next question opens", async () => {
    drawRounds();
    const answer = holdCall(openCall);
    await open();
    await answer("failed");
    await press(button("Abrir a rodada 6"));
    expect(alerts()).toEqual([]);
  });

  it.each([
    [
      "a newer draft",
      viewWith(undefined, { startedAt: NEWER }),
      [TEXTS.undone],
    ],
    ["no draft now", { kind: "no_draft", year: 2027 } as const, []],
  ])(
    "leaves undone to the page's own message with %s, focus on its heading",
    async (_, next, messages) => {
      const view = drawRounds();
      const answer = holdCall(openCall);
      await open();
      await answer("undone", () => view.page(next));
      expect(alerts()).toEqual(messages);
      expect(title()).toBeNull();
      expect(focused()).toBe(heading());
    },
  );
});

describe("extra-round-opening: after a cancelling", () => {
  it("says the round was cancelled and offers it again, with focus on the section's heading", async () => {
    const view = drawRounds(viewWith({ open: OPEN }));
    const answer = holdCall(cancelCall);
    await cancel();
    await answer(null, () => view.page(viewWith({ offer: OFFER })));
    expect(alerts()).toEqual([CANCELLED]);
    expect(button("Abrir a rodada 6")).toBeDefined();
    expect(focused()).toBe(title());
  });

  it("keeps the section for the message when nothing is left in it", async () => {
    const view = drawRounds(viewWith({ open: { ...OPEN, until: null } }));
    const answer = holdCall(cancelCall);
    await cancel();
    await answer(null, () => view.page(viewWith()));
    expect(alerts()).toEqual([CANCELLED]);
    expect(focused()).toBe(title());
  });

  it("does not slide the focus onto the button of a newer opening", async () => {
    const view = drawRounds(viewWith({ open: OPEN }));
    const answer = holdCall(cancelCall);
    await cancel();
    const newer = { ...OPEN, openedAt: "2027-02-06T15:00:00.000Z" };
    await answer("changed", () => view.page(viewWith({ open: newer })));
    expect(alerts()).toEqual([CHANGED]);
    expect(focused()).toBe(title());
  });

  it.each([
    ["has_picks", HAS_PICKS],
    ["round_closed", CLOSED],
  ])("says %s once the button has gone", async (problem, message) => {
    const view = drawRounds(viewWith({ open: OPEN }));
    const answer = holdCall(cancelCall);
    await cancel();
    await answer(problem, () => view.page(viewWith()));
    expect(alerts()).toEqual([message]);
    expect(focused()).toBe(title());
  });

  it("says that it failed, with focus on the button used", async () => {
    drawRounds(viewWith({ open: OPEN }));
    const answer = holdCall(cancelCall);
    await cancel();
    await answer("failed");
    expect(alerts()).toEqual([CANCEL_FAILED]);
    expect(focused()).toBe(button("Cancelar a rodada 6"));
  });
});

describe("extra-round-opening: one action of the page at a time", () => {
  it("sends one opening and opens no death's dialog while it is on its way", async () => {
    drawRounds();
    holdCall(openCall);
    await open();
    await press(button("Sim, abrir"));
    expect(openCall).toHaveBeenCalledTimes(1);
    await press(button("Registrar morte"));
    expect(screen.queryByLabelText("Data da morte")).toBeNull();
    await press(button("Escolher Famoso 1 como capitão"));
    expect(screen.queryByText("Confirmar capitão")).toBeNull();
  });

  it("asks about no round while a death's undo is on its way", async () => {
    const view = { ...viewWith({ offer: OFFER, open: OPEN }) };
    drawRounds({ ...view, deaths: [{ number: 1, date: "2027-02-01" }] });
    holdCall(deathCall);
    await press(button("Desfazer o registro da morte de Famoso 1"));
    await press(button("Sim, desfazer"));
    // The confirmation may be closed once stalled; here it stays in front.
    await press(button("Abrir a rodada 6"));
    await press(button("Cancelar a rodada 6"));
    expect(screen.queryByText("Abrir a rodada 6?")).toBeNull();
    expect(screen.queryByText("Cancelar a rodada 6?")).toBeNull();
    for (const name of ["Abrir a rodada 6", "Cancelar a rodada 6"]) {
      expect(button(name).getAttribute("aria-disabled")).toBe("true");
    }
  });
});
