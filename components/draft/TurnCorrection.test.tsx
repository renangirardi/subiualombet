// docs/features/pick-correction.md: the button of one's own turn.
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { CorrectionProvider } from "./CorrectionProvider";
import { DraftBoard } from "./DraftBoard";
import { TurnCorrection } from "./TurnCorrection";

describe("pick-correction: the button of a turn", () => {
  it("says the name to screen readers and shows the short text", () => {
    render(
      <TurnCorrection
        year={2027}
        startedAt="2027-01-05T12:00:00.000Z"
        number={1}
        name="Pele"
      />,
    );
    const button = screen.getByRole("button", { name: "Corrigir Pele" });
    expect(button.textContent).toBe("Corrigir");
  });

  it("shows markup in a name as text, in its accessible name too", () => {
    render(
      <TurnCorrection
        year={2027}
        startedAt="2027-01-05T12:00:00.000Z"
        number={1}
        name="<b>x</b>"
      />,
    );
    expect(
      screen.getByRole("button", { name: "Corrigir <b>x</b>" }),
    ).toBeDefined();
    expect(document.querySelector("b")).toBeNull();
  });

  it("is a plain button with the pencil hidden from screen readers", () => {
    render(
      <TurnCorrection
        year={2027}
        startedAt="2027-01-05T12:00:00.000Z"
        number={1}
        name="Pele"
      />,
    );
    const button = screen.getByRole("button");
    expect(button.getAttribute("type")).toBe("button");
    expect(button.querySelector("svg")!.getAttribute("aria-hidden")).toBe(
      "true",
    );
    expect(button.querySelector("span")).toBeNull();
    // Without a provider it does nothing.
    fireEvent.click(button);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

const PLAYERS = ["Caio", "Ana", "Duda", "Bia"].map((name, index) => ({
  position: index + 1,
  name,
  imageUrl: null,
  listPosition: index,
}));
const FAMOUS = Array.from({ length: 20 }, (_, index) => `Famoso ${index + 1}`);

const draw = (count: number, ownPosition: number | null) =>
  render(
    <CorrectionProvider action={vi.fn()}>
      <DraftBoard
        year={2027}
        startedAt="2027-01-05T12:00:00.000Z"
        players={PLAYERS}
        picks={FAMOUS.slice(0, count)}
        onTurn={false}
        ownPosition={ownPosition}
      />
    </CorrectionProvider>,
  );

const names = () =>
  screen
    .queryAllByRole("button")
    .map((button) => button.getAttribute("aria-label"));

describe("pick-correction criterion 1: the buttons of the board", () => {
  it.each<[number, number | null, number[]]>([
    [0, 1, []],
    [9, 1, [1, 8, 9]],
    [20, 2, [2, 7, 10, 15, 18]],
    [20, 4, [4, 5, 12, 13, 20]],
    [20, null, []],
  ])("with %i picks has, for place %s, turns %j", (count, place, turns) => {
    draw(count, place);
    expect(names()).toEqual(turns.map((turn) => `Corrigir Famoso ${turn}`));
  });

  it("puts each button below the picked name, which stays as it was", () => {
    draw(1, 1);
    const button = screen.getByRole("button");
    expect(button.previousElementSibling!.textContent).toBe("Famoso 1");
    expect(button.parentElement!.children).toHaveLength(3);
    expect(button.closest("li")!.attributes).toHaveLength(0);
  });

  it("has no violation with the buttons", async () => {
    const { container } = draw(20, 1);
    await expectNoA11yViolations(container);
  });
});
