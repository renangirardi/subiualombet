// docs/features/current-round-first.md, on a page that changes by itself:
// criteria 3 and 4, and the edge cases.
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { textOf } from "@/testing/announcement.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  TEXTS,
  TWENTY,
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
  listen,
  newName,
  openCorrection,
  openList,
  pickAction,
  pickButton,
  press,
  searchField,
  setUpFakeRoute,
  tick,
  turnLine,
  type,
  update,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

/** The numbers of the rounds, from top to bottom. */
const order = () =>
  [...document.querySelectorAll('h2[id^="draft-round-"]')].map((each) =>
    Number(each.id.split("-")[2]),
  );
const roundOf = (number: number) =>
  document.getElementById(`draft-round-${number}`)!.parentElement!
    .parentElement!;
const labels = () => screen.queryAllByText(/^Rodada (atual|encerrada)$/).length;

const FIRST_ROUND = [1, 2, 3, 4, 5];
const SECOND_ROUND = [2, 3, 4, 5, 1];
const three = TWENTY.slice(0, 3);
const four = TWENTY.slice(0, 4);

describe("current-round-first criterion 3: it follows the draft", () => {
  it("moves round 1 last on an update with the fourth pick, with no reload, and says the pick once", async () => {
    drawLive(boardOf({ picks: three }));
    const first = roundOf(1);
    const heard = listen();
    await update(boardOf({ picks: four }));
    expect(order()).toEqual(SECOND_ROUND);
    expect(within(roundOf(2)).getByText("Rodada atual")).toBeDefined();
    expect(roundOf(1)).toBe(first);
    for (const name of four) {
      expect(within(first).getByText(name)).toBeDefined();
    }
    expect(textOf(dialog()!)).toBe(
      "Bia escolheu: Nome 4Agora é a vez de: Bia.Continuar",
    );
    expect(heard()).toEqual([]);
  });

  // Edge case "The last friend of a round opens the next".
  it("does the same for Bia's own fourth pick, with focus on the turn line", async () => {
    const view = drawLive(boardOf({ own: 4, picks: three }));
    await choose("Pelé");
    const answer = holdAction(pickAction);
    await press("Confirmar escolha");
    await answer(null, () =>
      view.page(boardOf({ own: 4, picks: [...three, "Pelé"] })),
    );
    expect(order()).toEqual(SECOND_ROUND);
    expect(focused()).toBe(turnLine());
    expect(within(roundOf(1)).getByText("Pelé")).toBeDefined();
    // Her turn, 5, is the first of the round now on top.
    expect(pickButton()).not.toBeNull();
    expect(
      within(roundOf(2)).getAllByRole("listitem")[0].textContent,
    ).toContain("Bia");
  });

  it("lists 1 to 5 with no label once the twentieth pick arrives", async () => {
    drawLive(boardOf({ picks: TWENTY.slice(0, 19) }));
    expect(order()).toEqual([5, 1, 2, 3, 4]);
    await update(boardOf({ picks: TWENTY }));
    expect(order()).toEqual(FIRST_ROUND);
    expect(labels()).toBe(0);
    expect(document.querySelector("[aria-current]")).toBeNull();
  });
});

/** Every call of the app that could move the page. */
function watchScrolling() {
  const scroll = vi.fn();
  vi.stubGlobal("scrollTo", scroll);
  vi.stubGlobal("scrollBy", scroll);
  Element.prototype.scrollIntoView = scroll;
  return scroll;
}

/** Caio's page with three picks, his being the first. */
const caio = () => drawLive(boardOf({ picks: three }));
const fourth = () => update(boardOf({ picks: four }));
const correct = () => button("Corrigir Nome 1");

describe("current-round-first criterion 4: nothing in hand is lost", () => {
  it("keeps focus on the same 'Corrigir' button as its round goes last, asking no scroll", async () => {
    caio();
    const held = correct();
    held.focus();
    const scroll = watchScrolling();
    await fourth();
    expect(order()).toEqual(SECOND_ROUND);
    await press("Continuar");
    expect(focused()).toBe(held);
    expect(correct()).toBe(held);
    expect(roundOf(1).contains(held)).toBe(true);
    expect(scroll).not.toHaveBeenCalled();
  });

  it("keeps a correction's list open, with its search and focus, and 'Voltar' goes to the moved button", async () => {
    caio();
    await openCorrection("Nome 1");
    const open = dialog();
    const field = correctionField();
    type(field, "Edson");
    field.focus();
    await fourth();
    expect(order()).toEqual(SECOND_ROUND);
    expect(dialog()).toBe(open);
    expect(correctionField()).toBe(field);
    expect(field.value).toBe("Edson");
    expect(focused()).toBe(field);
    await press("Voltar");
    await press("Continuar");
    expect(focused()).toBe(correct());
  });

  async function confirmingCorrection() {
    caio();
    await openCorrection("Nome 1", "Edson");
    const inside = focused() as HTMLElement;
    expect(dialog()!.contains(inside)).toBe(true);
    await fourth();
    expect(order()).toEqual(SECOND_ROUND);
    expect(newName()).toBe("Edson");
    expect(focused()).toBe(inside);
  }

  it("keeps a correction's confirmation, and 'Voltar' goes to the moved button", async () => {
    await confirmingCorrection();
    await press("Voltar");
    await press("Continuar");
    expect(focused()).toBe(correct());
  });

  it("saves turn 1 from that confirmation", async () => {
    await confirmingCorrection();
    await press("Salvar correção");
    expect(Object.fromEntries(correctAction.mock.calls[0][0])).toMatchObject({
      number: "1",
      current: "Nome 1",
      name: "Edson",
    });
    // Only the announcement is open: the correction's dialog is closed.
    expect(textOf(dialog()!)).toBe(
      "Bia escolheu: Nome 4Agora é a vez de: Bia.Continuar",
    );
  });

  // Bia has turns 4 and 5: saved on her other device, turn 4 leaves her on turn.
  const bia = () => drawLive(boardOf({ own: 4, picks: three }));
  const elsewhere = () => update(boardOf({ own: 4, picks: four }));

  it("closes Bia's list of names for turn 4 as today, saying why, with the rounds moved", async () => {
    bia();
    await openList();
    searchField().focus();
    await elsewhere();
    expect(dialog()).toBeNull();
    expect(alert()).toBe(TEXTS.turnOver);
    expect(focused()).toBe(turnLine());
    expect(order()).toEqual(SECOND_ROUND);
  });

  it("keeps Bia's confirmation for turn 4, and confirming gets `turn_over`", async () => {
    const view = bia();
    await choose("Pelé");
    const inside = focused();
    await elsewhere();
    expect(dialog()).not.toBeNull();
    expect(focused()).toBe(inside);
    expect(order()).toEqual(SECOND_ROUND);
    const answer = holdAction(pickAction);
    await press("Confirmar escolha");
    expect(pickAction.mock.calls[0][0].get("number")).toBe("4");
    await answer("turn_over", () =>
      view.page(boardOf({ own: 4, picks: four })),
    );
    expect(dialog()).toBeNull();
    expect(alert()).toBe(TEXTS.turnOver);
    expect(focused()).toBe(turnLine());
  });

  it("returns Bia from that confirmation to the button of turn 5", async () => {
    bia();
    await choose("Pelé");
    await elsewhere();
    await press("Voltar");
    expect(focused()).toBe(pickButton());
    expect(pickAction).not.toHaveBeenCalled();
  });

  it("takes a late message and a substituted photo along with their turn", async () => {
    const withPhoto = (picks: string[]) => {
      const board = boardOf({ picks });
      board.players[0].imageUrl = "https://example.com/caio.png";
      return board;
    };
    drawLive(withPhoto(three));
    fireEvent.error(roundOf(1).querySelector("img")!);
    await openCorrection("Nome 1", "Edson");
    const answer = holdAction(correctAction);
    await press("Salvar correção");
    await tick(10_000);
    await press("Voltar");
    expect(dialog()).toBeNull();
    await answer("name_taken");
    await update(withPhoto(four));
    expect(order()).toEqual(SECOND_ROUND);
    expect(within(roundOf(1)).getByRole("alert").textContent).toBe(
      TEXTS.nameTaken,
    );
    expect(roundOf(1).querySelector("img")).toBeNull();
  });
});

describe("current-round-first edge cases", () => {
  it("goes straight to the order of 9 picks from 3, and back when picks are deleted", async () => {
    drawLive(boardOf({ picks: three }));
    await update(boardOf({ picks: TWENTY.slice(0, 9) }));
    expect(order()).toEqual([3, 4, 5, 1, 2]);
    expect(labels()).toBe(3);
    await update(boardOf({ picks: three }));
    expect(order()).toEqual(FIRST_ROUND);
    expect(labels()).toBe(1);
  });

  it("starts again from round 1 after the draft is undone and drawn anew", async () => {
    drawLive(boardOf({ picks: TWENTY.slice(0, 9) }));
    await update(null);
    expect(order()).toEqual([]);
    await update(boardOf({ startedAt: AGAIN }));
    expect(order()).toEqual(FIRST_ROUND);
    expect(within(roundOf(1)).getByText("Rodada atual")).toBeDefined();
  });
});
