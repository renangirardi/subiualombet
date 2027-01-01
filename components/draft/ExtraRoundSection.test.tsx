// The section of the extra round on the year page
// (docs/features/extra-round-opening.md, criteria 3, 4 and 6): what it says,
// its two confirmations, and the automated accessibility checks.
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  button,
  dialog,
  press,
  queryButton,
} from "@/testing/deathRoom.harness";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  OFFER,
  OPEN,
  OPENED_AT,
  STARTED,
  cancelCall,
  drawRounds,
  holdCall,
  openCall,
  sent,
  setUpRoundRoom,
  title,
  viewWith,
} from "@/testing/roundRoom.harness";

setUpFakeDialog();
setUpRoundRoom();

const OFFERED =
  "Nenhum ponto registrado em janeiro. Vocês podem abrir a rodada 6 até 28/02/2027, e cada um escolhe mais um nome.";
const OPENED =
  "Ana abriu a rodada 6, porque janeiro não teve pontos. Ninguém escolheu ainda.";
const CHECK =
  "Antes, confira se todas as mortes de janeiro já foram registradas. Depois de aberta, um registro atrasado vale ponto, mas não desfaz a rodada.";
const EFFECT =
  "Cada um dos quatro escolhe mais um nome. Dá para cancelar até a primeira escolha.";
const FOR_ALL = "A rodada será cancelada para os quatro.";
const AGAIN =
  "Dá para abrir de novo até 28/02/2027, se janeiro continuar sem pontos.";
const OVER =
  "O prazo de janeiro já acabou, então esta rodada não poderá ser aberta de novo.";

const headings = () =>
  screen.getAllByRole("heading", { level: 2 }).map((each) => each.textContent);

/** The question and what it says, as the dialog names and describes itself. */
function asked() {
  const open = dialog()!;
  const text = (id: string) => document.getElementById(id)!;
  const question = text(open.getAttribute("aria-labelledby")!).textContent;
  const details = text(open.getAttribute("aria-describedby")!);
  return {
    question,
    texts: [...details.querySelectorAll("p")].map((each) => each.textContent),
    buttons: [...open.querySelectorAll("button")].map(
      (each) => each.textContent,
    ),
  };
}

describe("extra-round-opening: what the section says", () => {
  it("stands between one's own captain and the scoreboard", () => {
    drawRounds();
    expect(headings().slice(0, 3)).toEqual([
      "Seu capitão",
      "Rodada extra",
      "Placar",
    ]);
  });

  it("is left out with nothing to offer or to cancel", () => {
    drawRounds(viewWith());
    expect(title()).toBeNull();
  });

  it("is left out for a friend who does not play", () => {
    drawRounds(viewWith({ offer: OFFER }, { own: null }));
    expect(title()).toBeNull();
    expect(queryButton("Abrir a rodada 6")).toBeNull();
  });

  it("offers the month with its number and last day", () => {
    drawRounds();
    expect(screen.getByText(OFFERED)).toBeDefined();
    expect(button("Abrir a rodada 6")).toBeDefined();
    expect(queryButton("Cancelar a rodada 6")).toBeNull();
    expect(screen.queryByRole("link", { name: /Ir para a rodada/ })).toBeNull();
  });

  it("tells of an open round, with the link and the way to cancel", () => {
    drawRounds(viewWith({ open: OPEN }));
    expect(screen.getByText(OPENED)).toBeDefined();
    const link = screen.getByRole("link", { name: "Ir para a rodada 6" });
    expect(link.getAttribute("href")).toBe("/seasons/2027/draft");
    expect(button("Cancelar a rodada 6")).toBeDefined();
    expect(queryButton("Abrir a rodada 6")).toBeNull();
  });

  it("calls a friend with no name Amigo sem nome", () => {
    drawRounds(viewWith({ open: { ...OPEN, openedBy: "" } }));
    expect(
      screen.getByText(OPENED.replace("Ana", "Amigo sem nome")),
    ).toBeDefined();
  });

  it("shows the open round and a newer offer together", () => {
    const offer = { number: 7, month: 2, until: "2027-03-31" };
    drawRounds(viewWith({ offer, open: OPEN }));
    expect(button("Cancelar a rodada 6")).toBeDefined();
    expect(button("Abrir a rodada 7")).toBeDefined();
  });
});

describe("extra-round-opening: the confirmations", () => {
  it("asks before opening, and Voltar sends nothing and keeps the focus", async () => {
    drawRounds();
    await press(button("Abrir a rodada 6"));
    expect(asked()).toEqual({
      question: "Abrir a rodada 6?",
      texts: [CHECK, EFFECT],
      buttons: ["Sim, abrir", "Voltar"],
    });
    await press(button("Voltar"));
    expect(dialog()).toBeNull();
    expect(openCall).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button("Abrir a rodada 6"));
  });

  it("sends the draft and the month seen", async () => {
    drawRounds();
    holdCall(openCall);
    await press(button("Abrir a rodada 6"));
    await press(button("Sim, abrir"));
    expect(sent(openCall)).toEqual({
      year: "2027",
      startedAt: STARTED,
      month: "1",
    });
  });

  it.each([
    ["while its month can open it again", "2027-02-28", AGAIN],
    ["once its month is over for good", null, OVER],
  ])("asks before cancelling %s", async (_, until, second) => {
    drawRounds(viewWith({ open: { ...OPEN, until } }));
    await press(button("Cancelar a rodada 6"));
    expect(asked()).toEqual({
      question: "Cancelar a rodada 6?",
      texts: [FOR_ALL, second],
      buttons: ["Sim, cancelar", "Voltar"],
    });
    await press(button("Voltar"));
    expect(cancelCall).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button("Cancelar a rodada 6"));
  });

  it("sends the draft, the number and when it was opened", async () => {
    drawRounds(viewWith({ open: OPEN }));
    holdCall(cancelCall);
    await press(button("Cancelar a rodada 6"));
    await press(button("Sim, cancelar"));
    expect(sent(cancelCall)).toEqual({
      year: "2027",
      startedAt: STARTED,
      number: "6",
      openedAt: OPENED_AT,
    });
  });
});

describe("extra-round-opening criterion 6: accessibility of the year page", () => {
  it.each([
    ["the offer", { offer: OFFER }, null],
    ["the open round", { open: OPEN }, null],
    ["both", { offer: { ...OFFER, number: 7, month: 2 }, open: OPEN }, null],
    ["the opening's dialog", { offer: OFFER }, "Abrir a rodada 6"],
    ["the cancelling's dialog", { open: OPEN }, "Cancelar a rodada 6"],
  ])("has no violations with %s", async (_, section, opener) => {
    drawRounds(viewWith(section));
    if (opener) await press(button(opener));
    expect(dialog() !== null).toBe(opener !== null);
    await expectNoA11yViolations(document.body.firstElementChild!);
  });
});
