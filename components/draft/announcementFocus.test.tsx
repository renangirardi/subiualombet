// Criterion 4 of docs/features/pick-announcement.md: the turn and the focus.
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  duda,
  shown,
  stopWatchingScrolling,
  watchScrolling,
} from "@/testing/announcement.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  boardOf,
  button,
  correctionField,
  dialog,
  drawLive,
  focused,
  heading,
  openCorrection,
  openList,
  pickButton,
  press,
  searchField,
  setUpFakeRoute,
  turnLine,
  update,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();
afterEach(stopWatchingScrolling);

const link = () => screen.getByRole("link", { name: "Voltar ao início" });
const zico = { picks: ["Pelé", "Zico"] };

/** A page other than the draft's, as a navigation puts in its place. */
const OtherPage = () => <h1>Listas</h1>;

/** The same, with a field that takes the focus as the page is drawn. */
const PageWithField = () => (
  <>
    <h1>Listas</h1>
    <input aria-label="Busca" ref={(field) => field?.focus()} />
  </>
);

/** The draft page with the announcement open, over a focused link. */
async function announceOverLink(strict = false) {
  const view = drawLive(duda(), { strict });
  link().focus();
  await update(duda({ picks: ["Pelé"] }));
  expect(focused()).toBe(button("Continuar"));
  return view;
}

/** Presses "Continuar", and expects nothing but focus moves without scroll. */
async function closeWithoutScroll() {
  const watched = watchScrolling();
  await press("Continuar");
  expect(watched.focus.mock.calls.length).toBeGreaterThan(0);
  for (const call of watched.focus.mock.calls) {
    expect(call).toEqual([{ preventScroll: true }]);
  }
  expect(watched.scroll).not.toHaveBeenCalled();
}

describe("pick-announcement criterion 4: the turn and the focus", () => {
  it("opens with the focus on 'Continuar'", async () => {
    drawLive(duda());
    link().focus();
    await update(duda(zico));
    expect(focused()).toBe(button("Continuar"));
  });

  it("puts Ana on 'Escolher um nome' with one press, which opens the list", async () => {
    drawLive(boardOf({ own: 2 }));
    link().focus();
    await update(boardOf({ own: 2, picks: ["Pelé"] }));
    expect(shown().at(-1)).toBe("Agora é a sua vez!");
    await press("Continuar");
    expect(focused()).toBe(pickButton());
    await openList();
    expect(focused()).toBe(searchField());
  });

  it("gives the focus back to where it was", async () => {
    drawLive(duda());
    link().focus();
    await update(duda({ picks: ["Pelé"] }));
    await closeWithoutScroll();
    expect(focused()).toBe(link());
  });

  it("gives it where the correction closing just before would have put it", async () => {
    drawLive(boardOf({ picks: ["Pelé"] }));
    await openCorrection("Pelé");
    correctionField().focus();
    await update(boardOf(zico));
    await press("Voltar");
    expect(focused()).toBe(button("Continuar"));
    await closeWithoutScroll();
    expect(focused()).toBe(button("Corrigir Pelé"));
  });

  it("gives the turn line when the focused element left the page", async () => {
    drawLive(boardOf());
    pickButton()!.focus();
    await update(boardOf(zico));
    await closeWithoutScroll();
    expect(focused()).toBe(turnLine());
  });

  it("gives the turn line when the focused element leaves while it is open", async () => {
    drawLive(boardOf({ own: 2, picks: ["Pelé"] }));
    pickButton()!.focus();
    // Ana's turn is saved on another device, then Duda picks.
    await update(boardOf({ own: 2, picks: ["Pelé", "Zico", "Elis"] }));
    await closeWithoutScroll();
    expect(focused()).toBe(turnLine());
  });

  it("gives the turn line when the focus was on nothing", async () => {
    drawLive(duda());
    expect(focused()).toBe(document.body);
    await update(duda({ picks: ["Pelé"] }));
    await closeWithoutScroll();
    expect(focused()).toBe(turnLine());
  });

  it("gives the level 1 heading when the draft goes from under it", async () => {
    drawLive(duda());
    await update(duda({ picks: ["Pelé"] }));
    await update(null);
    expect(dialog()).toBeNull();
    expect(focused()).toBe(heading());
  });
});

// Back and forward leave the page with the dialog still open.
describe("pick-announcement criterion 4: the page is left", () => {
  it.each([
    ["", false],
    [" under Strict Mode", true],
  ])("moves the focus nowhere on the next page%s", async (_, strict) => {
    const view = await announceOverLink(strict);
    const watched = watchScrolling();
    view.rerender(<OtherPage />);
    expect(dialog()).toBeNull();
    expect(watched.focus).not.toHaveBeenCalled();
    expect(focused()).toBe(document.body);
  });

  it("leaves the focus on the field that the next page focused", async () => {
    const view = await announceOverLink();
    view.rerender(<PageWithField />);
    expect(focused()).toBe(screen.getByRole("textbox", { name: "Busca" }));
  });

  it("still gives the focus back when a new draft replaces this one", async () => {
    await announceOverLink();
    await update(duda({ startedAt: AGAIN }));
    expect(dialog()).toBeNull();
    expect(focused()).toBe(link());
  });
});
