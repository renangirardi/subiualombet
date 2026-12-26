import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DeathUndo } from "./DeathUndo";

describe("DeathUndo", () => {
  it("asks to undo the record of the name", () => {
    const onUndo = vi.fn();
    render(
      <DeathUndo
        number={1}
        name="Famoso 1"
        pending={false}
        notice={null}
        onUndo={onUndo}
      />,
    );
    const name = "Desfazer o registro da morte de Famoso 1";
    fireEvent.click(screen.getByRole("button", { name }));
    expect(onUndo).toHaveBeenCalledOnce();
  });
});
