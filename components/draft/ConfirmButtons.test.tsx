// The two buttons of the confirmation (docs/features/draft-undo.md, criterion 5).
import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmButtons } from "./ConfirmButtons";

function draw(pending: boolean, held: boolean) {
  const onConfirm = vi.fn();
  const onBack = vi.fn();
  const safe = createRef<HTMLButtonElement>();
  render(
    <ConfirmButtons
      confirmLabel="Sim"
      icon={null}
      pending={pending}
      held={held}
      safe={safe}
      onConfirm={onConfirm}
      onBack={onBack}
    />,
  );
  const confirm = screen.getByRole("button", { name: "Sim" });
  const back = screen.getByRole("button", { name: "Voltar" });
  return { confirm, back, safe, onConfirm, onBack };
}

describe("draft-undo: the buttons of the confirmation", () => {
  it("confirms and goes back while nothing is on its way", () => {
    const { confirm, back, onConfirm, onBack } = draw(false, false);
    fireEvent.click(confirm);
    fireEvent.click(back);
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("sends nothing while pending, and says so", () => {
    const { confirm, onConfirm } = draw(true, false);
    fireEvent.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(confirm.getAttribute("aria-disabled")).toBe("true");
  });

  it("does nothing on 'Voltar' while held, and says so", () => {
    const { back, onBack } = draw(true, true);
    fireEvent.click(back);
    expect(onBack).not.toHaveBeenCalled();
    expect(back.getAttribute("aria-disabled")).toBe("true");
  });

  it("opens the way back once no longer held, though still pending", () => {
    const { back, onBack } = draw(true, false);
    fireEvent.click(back);
    expect(onBack).toHaveBeenCalledOnce();
    expect(back.getAttribute("aria-disabled")).toBe("false");
  });

  it("hands the safe ref the 'Voltar' button", () => {
    const { back, safe } = draw(false, false);
    expect(safe.current).toBe(back);
  });
});
