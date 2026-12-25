// docs/features/pick-correction.md: the button of one's own turn.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
});
