// Where focus goes when an undo is refused (docs/features/draft-undo.md,
// criterion 6 and the edge case "1 December, both years started").
import { act, fireEvent, render, screen } from "@testing-library/react";
import { startTransition, useState } from "react";
import { describe, expect, it } from "vitest";
import type { DraftState, UndoResult } from "@/lib/draft/draftState";
import { useFakeDialog } from "@/testing/fakeDialog";
import { DraftSection } from "./DraftSection";

const players = [{ position: 1, name: "Ana", imageUrl: null, listPosition: 0 }];
// Each draft has its own moment, so the page gives it its own undo button.
const order = (year: number, startedAt = `${year}-01-05T12:00:00.000Z`) => ({
  year,
  startedAt,
  players,
  hasPicks: false,
});
const FIRST: DraftState = { order: order(2027), start: null };
const OTHER_YEAR: DraftState = {
  order: order(2026),
  start: { kind: "ready", years: [2027] },
};
const NO_ORDER: DraftState = {
  order: null,
  start: { kind: "ready", years: [2027, 2028] },
};
const NEWER: DraftState = {
  order: order(2027, "2027-01-05T12:00:00.001Z"),
  start: null,
};
const REFUSALS = ["failed", "replaced"] as const;

const button = (name: string) => screen.getByRole("button", { name });
const undoButton = (year: number) => button(`Desfazer o sorteio de ${year}`);
const heading = (name: string) => screen.getByRole("heading", { name });
const focused = () => document.activeElement;

/** The section, whose undo answers when the test says, with the page it sends. */
function drawLive() {
  type Reply = { next: DraftState; result: UndoResult };
  let arrive!: (reply: Reply) => void;
  function Live() {
    const [state, setState] = useState(FIRST);
    return (
      <>
        <button type="button">Fora do sorteio</button>
        <DraftSection
          state={state}
          startAction={async () => ({ failed: false })}
          undoAction={async () => {
            const reply = await new Promise<Reply>((done) => (arrive = done));
            startTransition(() => setState(reply.next));
            return reply.result;
          }}
        />
      </>
    );
  }
  render(<Live />);
  return (next: DraftState, problem: UndoResult["problem"]) =>
    act(async () => arrive({ next, result: { problem } }));
}

async function confirmUndo(year: number) {
  fireEvent.click(undoButton(year));
  await act(async () => {
    fireEvent.click(button("Sim, desfazer"));
  });
}

/** The browser closes the dialog by itself, the call still on its way. */
async function closeConfirmation() {
  const dialog = screen.getByRole("dialog") as HTMLDialogElement;
  await act(async () => {
    dialog.close();
    await new Promise((done) => setTimeout(done));
  });
}

describe("draft-undo criterion 6: focus after a refusal off the page", () => {
  useFakeDialog();

  it.each(REFUSALS)(
    "goes to the other year's heading, not its undo, after '%s'",
    async (problem) => {
      const answer = drawLive();
      await confirmUndo(2027);
      await answer(OTHER_YEAR, problem);
      expect(focused()).toBe(heading("Ordem do draft de 2026"));
      expect(focused()).not.toBe(undoButton(2026));
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );

  it.each(REFUSALS)(
    "goes to the other year's heading when '%s' arrives late",
    async (problem) => {
      const answer = drawLive();
      await confirmUndo(2027);
      await closeConfirmation();
      expect(focused()).toBe(undoButton(2027));
      await answer(OTHER_YEAR, problem);
      expect(focused()).toBe(heading("Ordem do draft de 2026"));
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );

  it.each(REFUSALS)(
    "leaves focus where the friend put it when '%s' arrives late",
    async (problem) => {
      const answer = drawLive();
      await confirmUndo(2027);
      await closeConfirmation();
      const elsewhere = button("Fora do sorteio");
      elsewhere.focus();
      await answer(OTHER_YEAR, problem);
      expect(focused()).toBe(elsewhere);
    },
  );

  it.each(REFUSALS)(
    "goes to 'Sorteio da ordem' when no order is shown after '%s'",
    async (problem) => {
      const answer = drawLive();
      await confirmUndo(2027);
      await answer(NO_ORDER, problem);
      expect(focused()).toBe(heading("Sorteio da ordem"));
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );
});

describe("draft-undo criterion 6: focus after a refusal on the page", () => {
  useFakeDialog();

  it.each([
    ["failed", FIRST],
    ["replaced", NEWER],
  ] as const)(
    "stays on the undo button, with the message, after '%s'",
    async (problem, next) => {
      const answer = drawLive();
      await confirmUndo(2027);
      await answer(next, problem);
      expect(focused()).toBe(undoButton(2027));
      expect(screen.getByRole("alert")).toBeDefined();
    },
  );

  it("returns to the shown order's undo button on the next undo of it", async () => {
    const answer = drawLive();
    await confirmUndo(2027);
    await answer(OTHER_YEAR, "failed");
    await confirmUndo(2026);
    await answer(OTHER_YEAR, "failed");
    expect(focused()).toBe(undoButton(2026));
    expect(screen.getByRole("alert")).toBeDefined();
  });

  it("returns to the shown order's undo button on a later 'Voltar'", async () => {
    const answer = drawLive();
    await confirmUndo(2027);
    await answer(OTHER_YEAR, "failed");
    fireEvent.click(undoButton(2026));
    fireEvent.click(button("Voltar"));
    expect(focused()).toBe(undoButton(2026));
  });
});
