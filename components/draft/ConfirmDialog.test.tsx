// The question both the start and the undo of a draft ask
// (docs/features/draft-undo.md, criteria 5 and 6). What the start asks of it is
// in ConfirmDraft.test.tsx.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFakeDialog } from "@/testing/fakeDialog";
import { ConfirmDialog } from "./ConfirmDialog";

function dialog(question: string, pending = false, onBack = () => {}) {
  return (
    <ConfirmDialog
      question={question}
      confirmLabel="Sim"
      icon={null}
      pending={pending}
      onConfirm={() => {}}
      onBack={onBack}
    >
      <p>Primeira frase.</p>
      <p>Segunda frase.</p>
    </ConfirmDialog>
  );
}

describe("draft-undo: the shared confirmation", () => {
  useFakeDialog();
  afterEach(() => vi.useRealTimers());

  it("is named by the question and described by every paragraph after it", () => {
    render(dialog("Apagar?"));
    expect(
      screen.getByRole("dialog", {
        name: "Apagar?",
        description: "Primeira frase. Segunda frase.",
      }),
    ).toBeDefined();
  });

  it("keeps each of two dialogs named by its own question", () => {
    render(
      <>
        {dialog("Uma?")}
        {dialog("Outra?")}
      </>,
    );
    expect(screen.getByRole("dialog", { name: "Uma?" })).not.toBe(
      screen.getByRole("dialog", { name: "Outra?" }),
    );
  });

  it("holds the way back again for a second call, until its own 10 seconds", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const onBack = vi.fn();
    render(dialog("Apagar?", true, onBack));
    const back = screen.getByRole("button", { name: "Voltar" });
    await act(() => vi.advanceTimersByTime(9_999));
    fireEvent.click(back);
    expect(onBack).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTime(1));
    fireEvent.click(back);
    expect(onBack).toHaveBeenCalledOnce();
  });
});
