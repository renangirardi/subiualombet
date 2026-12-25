// Criterion 3 of docs/features/draft-order.md: the question before a draw.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { showModal, useFakeDialog } from "@/testing/fakeDialog";
import { ConfirmDraft } from "./ConfirmDraft";

const QUESTION = "Sortear a ordem do draft de 2027?";
const WARNING =
  "A ordem vale para os quatro. Só desfaça o sorteio se for engano.";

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

describe("draft-order: a start that gets no answer", () => {
  useFakeDialog();
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it("still holds the friend just before 10 seconds", async () => {
    const { dialog, back, onBack } = open(true);
    await wait(9_999);
    fireEvent.click(back);
    escape(dialog);
    expect(onBack).not.toHaveBeenCalled();
    expect(back.getAttribute("aria-disabled")).toBe("true");
  });

  it.each([
    ["Voltar", ({ back }: ReturnType<typeof open>) => fireEvent.click(back)],
    ["Escape", ({ dialog }: ReturnType<typeof open>) => escape(dialog)],
  ])("goes back on %s from 10 seconds on", async (_, goBack) => {
    const view = open(true);
    await wait(10_000);
    expect(view.back.getAttribute("aria-disabled")).toBe("false");
    goBack(view);
    expect(view.onBack).toHaveBeenCalledOnce();
  });

  it("never confirms again, however long it has been", async () => {
    const { confirm, onConfirm } = open(true);
    await wait(60_000);
    fireEvent.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(confirm.getAttribute("aria-disabled")).toBe("true");
  });

  it("leaves no timer behind when the answer arrives in time", async () => {
    const dialog = (pending: boolean) => (
      <ConfirmDraft
        year={2027}
        pending={pending}
        onConfirm={() => {}}
        onBack={() => {}}
      />
    );
    const { rerender } = render(dialog(true));
    await wait(9_000);
    rerender(dialog(false));
    // A timer left from the first start would release this one a second in.
    rerender(dialog(true));
    await wait(1_000);
    const back = screen.getByRole("button", { name: "Voltar" });
    expect(back.getAttribute("aria-disabled")).toBe("true");
  });
});
