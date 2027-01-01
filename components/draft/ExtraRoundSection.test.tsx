// The section of the extra round on the year page.
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ExtraRoundSection } from "./ExtraRoundSection";

type Props = Parameters<typeof ExtraRoundSection>[0];

function draw(over: Partial<Props> = {}) {
  const onAsk = vi.fn();
  const props = {
    year: 2027,
    startedAt: "2026-12-31T23:00:00.000Z",
    section: undefined,
    notice: null,
    pending: false,
    onAsk,
    ...over,
  };
  return { onAsk, ...render(<ExtraRoundSection {...props} />) };
}

const offer = { number: 6, month: 1, until: "2027-02-28" };

describe("extra-round-opening: the section", () => {
  it("is left out with nothing to show", () => {
    expect(draw().container.innerHTML).toBe("");
  });

  it("asks about the offered round from its button", () => {
    const { onAsk } = draw({ section: { offer } });
    const button = screen.getByRole("button", { name: "Abrir a rodada 6" });
    fireEvent.click(button);
    expect(onAsk).toHaveBeenCalledWith(
      expect.objectContaining({ action: "open", number: 6, month: 1 }),
      button,
    );
  });
});
