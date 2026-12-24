// Criterion 3 of docs/features/draft-order.md: the question before a draw.
import { fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import { showModal, useFakeDialog } from "@/testing/fakeDialog";
import { ConfirmDraft } from "./ConfirmDraft";

const QUESTION = "Sortear a ordem do draft de 2027?";
const WARNING = "A ordem vale para os quatro e não será sorteada de novo.";

function open(pending = false) {
  const onConfirm = vi.fn();
  const onBack = vi.fn();
  render(
    <StrictMode>
      <ConfirmDraft
        year={2027}
        pending={pending}
        onConfirm={onConfirm}
        onBack={onBack}
      />
    </StrictMode>,
  );
  return {
    onConfirm,
    onBack,
    dialog: screen.getByRole("dialog") as HTMLDialogElement,
    confirm: screen.getByRole("button", { name: "Confirmar sorteio" }),
    back: screen.getByRole("button", { name: "Voltar" }),
  };
}

const escape = (dialog: Element) => {
  const event = new Event("cancel", { cancelable: true });
  fireEvent(dialog, event);
  return event;
};
const later = () => new Promise((resolve) => setTimeout(resolve));

describe("draft-order: the confirmation", () => {
  useFakeDialog();

  it("opens as a modal named by the question and described by the warning", async () => {
    const { dialog, onBack } = open();
    await later();
    expect(showModal).toHaveBeenCalled();
    expect(dialog.open).toBe(true);
    expect(
      screen.getByRole("dialog", { name: QUESTION, description: WARNING }),
    ).toBe(dialog);
    expect(dialog.textContent).toContain(QUESTION + WARNING);
    // The close event of an effect that ran twice is not a "go back".
    expect(onBack).not.toHaveBeenCalled();
  });

  it("puts focus on the safe button", () => {
    const { back } = open();
    expect(document.activeElement).toBe(back);
  });

  it("confirms only on the confirm button", () => {
    const { confirm, onConfirm, onBack } = open();
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onBack).not.toHaveBeenCalled();
  });

  it("goes back on Voltar, confirming nothing", () => {
    const { back, onConfirm, onBack } = open();
    fireEvent.click(back);
    expect(onBack).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("goes back on Escape, and leaves the closing to its owner", () => {
    const { dialog, onBack } = open();
    expect(escape(dialog).defaultPrevented).toBe(true);
    expect(onBack).toHaveBeenCalledOnce();
    expect(dialog.open).toBe(true);
  });

  it("goes back when the browser closes it anyway", async () => {
    const { dialog, onBack } = open();
    await later();
    dialog.close();
    await later();
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("does nothing on any button or Escape while the start is on its way", () => {
    const { dialog, confirm, back, onConfirm, onBack } = open(true);
    fireEvent.click(confirm);
    fireEvent.click(back);
    expect(escape(dialog).defaultPrevented).toBe(true);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onBack).not.toHaveBeenCalled();
    for (const button of [confirm, back]) {
      expect(button.getAttribute("aria-disabled")).toBe("true");
      // Not `disabled`, which would drop focus.
      expect(button.hasAttribute("disabled")).toBe(false);
    }
  });
});
