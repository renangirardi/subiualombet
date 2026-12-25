// The edge case "A start still on its way" of docs/features/draft-order.md: the
// confirmation closed before the answer, and where focus goes when it arrives.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { startTransition, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { DraftState, StartResult } from "@/lib/draft/draftState";
import { useFakeDialog } from "@/testing/fakeDialog";
import { DraftSection } from "./DraftSection";
import { StartDraft } from "./StartDraft";

const FAILURE = "Não foi possível fazer o sorteio. Tente novamente.";
const DONE = { failed: false };
const FAILED = { failed: true };
const ORDER = {
  year: 2027,
  startedAt: "2027-01-05T12:00:00.000Z",
  players: [{ position: 1, name: "Ana", imageUrl: null, listPosition: 0 }],
  hasPicks: false,
};

const button = (name: string) => screen.getByRole("button", { name });
const start = () => button("Sortear a ordem de 2027");
const focused = () => document.activeElement;

/** Press the start button, then confirm. */
async function startAndConfirm() {
  fireEvent.click(start());
  await act(async () => {
    fireEvent.click(button("Confirmar sorteio"));
  });
}

describe("draft-order: a confirmation closed with the start on its way", () => {
  useFakeDialog();

  const orderHeading = (year = 2027) =>
    screen.getByRole("heading", { name: `Ordem do draft de ${year}` });

  /** The browser closes the dialog by itself, as Chromium's third Escape does. */
  async function forceClose() {
    const dialog = screen.getByRole("dialog") as HTMLDialogElement;
    await act(async () => {
      dialog.close();
      await new Promise((resolve) => setTimeout(resolve));
    });
  }

  /**
   * Confirms 2027 and has the dialog forced closed. `answer` then sends the
   * result, together with the section as the page shows it next.
   */
  async function closeWhilePending() {
    let resolve!: (value: [DraftState, StartResult]) => void;
    const arrival = new Promise<[DraftState, StartResult]>(
      (done) => (resolve = done),
    );
    const send = vi.fn(async () => {
      const [next, result] = await arrival;
      startTransition(() => live.show(next));
      return result;
    });
    const live: { show: (next: DraftState) => void } = { show: () => {} };
    function Live() {
      const [state, setState] = useState<DraftState>({
        order: null,
        start: { kind: "ready", years: [2027, 2026] },
      });
      live.show = setState;
      return (
        <>
          <button type="button">Sair</button>
          <DraftSection
            state={state}
            startAction={send}
            undoAction={async () => ({ problem: null })}
          />
        </>
      );
    }
    render(<Live />);
    await startAndConfirm();
    await forceClose();
    const answer = (next: DraftState, result: StartResult = DONE) =>
      act(async () => resolve([next, result]));
    return { send, answer };
  }

  const unchanged: DraftState = {
    order: null,
    start: { kind: "ready", years: [2027, 2026] },
  };

  // Every test answers: React joins async actions across renders, so one left
  // unanswered would keep the next test's start pending.
  it("keeps focus on the start button, marked unavailable but not disabled", async () => {
    const { answer } = await closeWhilePending();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(focused()).toBe(start());
    expect(start().getAttribute("aria-disabled")).toBe("true");
    // `disabled` would drop the focus it has just been given.
    expect(start().hasAttribute("disabled")).toBe(false);
    await answer(unchanged);
  });

  it("opens and sends nothing more when the start button is pressed", async () => {
    const { send, answer } = await closeWhilePending();
    fireEvent.click(start());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(send).toHaveBeenCalledOnce();
    await answer(unchanged);
  });

  it("disables the year choice until the answer arrives", async () => {
    const { answer } = await closeWhilePending();
    const radios = () => screen.getAllByRole("radio");
    expect(radios().map((radio) => radio.matches(":disabled"))).toEqual([
      true,
      true,
    ]);
    await answer(unchanged, FAILED);
    expect(radios().map((radio) => radio.matches(":disabled"))).toEqual([
      false,
      false,
    ]);
  });

  it("moves lost focus to the order's heading when only the order is left", async () => {
    const { answer } = await closeWhilePending();
    await answer({ order: ORDER, start: null });
    expect(screen.queryByRole("button", { name: /Sortear/ })).toBeNull();
    expect(focused()).toBe(orderHeading());
  });

  it("shows a failure with the start button available again and focused", async () => {
    const { answer } = await closeWhilePending();
    await answer(unchanged, FAILED);
    expect(screen.getByRole("alert").textContent).toBe(FAILURE);
    expect(start().getAttribute("aria-disabled")).toBe("false");
    expect(focused()).toBe(start());
    fireEvent.click(start());
    expect(screen.getByRole("dialog")).toBeDefined();
  });

  it("moves lost focus to the section's heading when friends are now missing", async () => {
    const { answer } = await closeWhilePending();
    await answer(
      { order: null, start: { kind: "waiting", names: [], missing: 4 } },
      FAILED,
    );
    expect(focused()).toBe(
      screen.getByRole("heading", { name: "Sorteio da ordem" }),
    );
  });

  it("leaves another year startable, its button focused", async () => {
    const { answer } = await closeWhilePending();
    await answer({
      order: { ...ORDER, year: 2026 },
      start: { kind: "ready", years: [2027] },
    });
    expect(start().getAttribute("aria-disabled")).toBe("false");
    expect(focused()).toBe(start());
    fireEvent.click(start());
    expect(screen.getByRole("dialog")).toBeDefined();
  });

  it("leaves focus where the friend moved it before the answer", async () => {
    const { answer } = await closeWhilePending();
    button("Sair").focus();
    await answer({ order: ORDER, start: null });
    expect(orderHeading()).toBeDefined();
    expect(focused()).toBe(button("Sair"));
  });

  it("lets Voltar leave a start unanswered for 10 seconds, starting nothing else", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      let answer!: (result: StartResult) => void;
      const action = vi.fn(
        () => new Promise<StartResult>((resolve) => (answer = resolve)),
      );
      render(<StartDraft years={[2027, 2026]} action={action} />);
      await startAndConfirm();
      await act(async () => vi.advanceTimersByTime(10_000));
      fireEvent.click(button("Voltar"));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(focused()).toBe(start());
      fireEvent.click(start());
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(action).toHaveBeenCalledOnce();
      await act(async () => answer(DONE));
    } finally {
      vi.useRealTimers();
    }
  });
});
