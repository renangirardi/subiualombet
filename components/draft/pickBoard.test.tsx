// Criterion 1 of docs/features/draft-picks.md: the board table and the picked
// names, as drawn; and criterion 6: the three states pass the automated checks.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { DraftBoard } from "./DraftBoard";
import { TURN_LINE_ID } from "./titleIds";

const PLAYERS = ["Caio", "Ana", "Duda", "Bia"].map((name, index) => ({
  position: index + 1,
  name,
  imageUrl: null,
  listPosition: index,
}));
const FAMOUS = Array.from({ length: 20 }, (_, index) => `Famoso ${index + 1}`);
const OVER = "O draft terminou: cada um tem seus cinco nomes.";

const draw = (count: number, onTurn: boolean, picks = FAMOUS.slice(0, count)) =>
  render(
    <DraftBoard
      year={2027}
      startedAt="2027-01-05T12:00:00.000Z"
      players={PLAYERS}
      picks={picks}
      onTurn={onTurn}
    />,
  );

/** The paragraphs of the turn line, without the pictures' stand-ins. */
function turnLine(): string[] {
  const line = document.getElementById(TURN_LINE_ID)!;
  return [...line.querySelectorAll("p")].map((paragraph) => {
    const copy = paragraph.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[aria-hidden]").forEach((each) => each.remove());
    return (
      [...copy.querySelectorAll("span:not(:has(span))")]
        .map((span) => span.textContent)
        .join(" ")
        .trim() || copy.textContent!
    );
  });
}

/** The turns by number: turn 1 first, wherever its round is on the page. */
const turns = () =>
  screen
    .getAllByRole<HTMLOListElement>("list")
    .sort((one, other) => one.start - other.start)
    .flatMap((list) => within(list).getAllByRole("listitem"));

const pickButton = () =>
  screen.queryByRole("button", { name: "Escolher um nome" });

describe("draft-picks criterion 1: the board table", () => {
  it.each<[number, boolean, string[]]>([
    [0, true, ["É a sua vez!", "Quem começa: Caio"]],
    [0, false, ["Quem começa: Caio"]],
    [1, true, ["É a sua vez!"]],
    [1, false, ["Agora é a vez de: Ana"]],
    [3, false, ["Agora é a vez de: Bia"]],
    [4, false, ["Agora é a vez de: Bia"]],
    [19, true, ["É a sua vez!"]],
    [19, false, ["Agora é a vez de: Bia"]],
    [20, false, [OVER]],
  ])("with %i picks, on turn: %s", (count, onTurn, line) => {
    draw(count, onTurn);
    expect(turnLine()).toEqual(line);
    expect(pickButton() !== null).toBe(onTurn && count < 20);
    expect(screen.queryByText(/Cada um escolhe/) !== null).toBe(count < 20);
  });

  it("shows each saved name in its own turn, apart from the friend's", () => {
    draw(5, false);
    const five = turns().slice(0, 5);
    for (const [index, item] of five.entries()) {
      const name = within(item).getByText(FAMOUS[index]);
      expect(name.previousElementSibling!.className).not.toBe(name.className);
    }
    expect(five[3].textContent).toContain("Bia");
    expect(five[4].textContent).toContain("Bia");
    for (const item of turns().slice(5)) {
      expect(item.textContent).not.toContain("Famoso");
    }
  });

  it("shows markup in a picked name as text", () => {
    draw(1, false, ["<b>x</b>"]);
    expect(within(turns()[0]).getByText("<b>x</b>")).toBeDefined();
    expect(document.querySelector("b")).toBeNull();
  });
});

describe("draft-picks criterion 6: the three states of the board", () => {
  it.each([
    [0, true],
    [0, false],
    [7, true],
    [7, false],
    [20, false],
  ])("has no violation with %i picks, on turn: %s", async (count, onTurn) => {
    const { container } = draw(count, onTurn);
    await expectNoA11yViolations(container);
  });
});
