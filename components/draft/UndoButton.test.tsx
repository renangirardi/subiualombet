import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { UndoButton } from "./UndoButton";

const draw = (problem: string | null, onUndo = vi.fn()) => {
  render(
    <UndoButton
      name="Tim Maia"
      data-unlisted-undo="Tim Maia"
      pending={false}
      problem={problem}
      onUndo={onUndo}
    />,
  );
  return screen.getByRole("button", {
    name: "Desfazer o registro da morte de Tim Maia",
  });
};

describe("UndoButton", () => {
  it("asks to undo, and can be found by the name", () => {
    const onUndo = vi.fn();
    const button = draw(null, onUndo);
    expect(button.dataset.unlistedUndo).toBe("Tim Maia");
    fireEvent.click(button);
    expect(onUndo).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says what went wrong right below", () => {
    const button = draw("Deu errado.");
    expect(button.nextElementSibling).toBe(screen.getByRole("alert"));
    expect(screen.getByRole("alert").textContent).toBe("Deu errado.");
  });
});
