// Criterion 5 of docs/features/draft-picks.md on `/`: no undo button with a
// pick, and where the answer `picked` puts its message and focus.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { startTransition, useState } from "react";
import { describe, expect, it } from "vitest";
import type { DraftState } from "@/lib/draft/draftState";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import { DraftSection } from "./DraftSection";

const PICKED =
  "O draft já tem escolhas, então o sorteio não pode mais ser desfeito.";
const players = [{ position: 1, name: "Ana", imageUrl: null, listPosition: 0 }];
const order = (year: number, hasPicks: boolean) => ({
  year,
  startedAt: "2027-01-05T12:00:00.000Z",
  players,
  hasPicks,
});
const ready = { kind: "ready" as const, years: [2028] };

const button = (name: string) => screen.getByRole("button", { name });
const heading = (name: string) => screen.getByRole("heading", { name });
const undoButton = () => screen.queryByRole("button", { name: /Desfazer/ });

/** The section, which the undo sends anew together with its answer. */
function drawLive(first: DraftState, next: DraftState) {
  function Live() {
    const [state, setState] = useState(first);
    return (
      <DraftSection
        state={state}
        startAction={async () => ({ failed: false })}
        undoAction={async () => {
          startTransition(() => setState(next));
          return { problem: "picked" as const };
        }}
      />
    );
  }
  return render(<Live />);
}

async function undo() {
  fireEvent.click(button("Desfazer o sorteio de 2027"));
  await act(async () => {
    fireEvent.click(button("Sim, desfazer"));
  });
}

describe("draft-picks criterion 5: the undo on `/`", () => {
  useFakeDialog();

  it("has no button with a pick, keeps order and link, and explains nothing", () => {
    render(
      <DraftSection
        state={{ order: order(2027, true), start: ready }}
        startAction={async () => ({ failed: false })}
        undoAction={async () => ({ problem: null })}
      />,
    );
    expect(undoButton()).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(heading("Ordem do draft de 2027")).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Abrir o draft de 2027" }),
    ).toBeDefined();
  });

  it.each([
    ["no start", null],
    ["a start on the page too", ready],
  ])(
    "puts the message below the link and focus on the order's heading, with %s",
    async (_, start) => {
      const { container } = drawLive(
        { order: order(2027, false), start },
        { order: order(2027, true), start },
      );
      await undo();
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toBe(PICKED);
      const link = screen.getByRole("link", { name: "Abrir o draft de 2027" });
      expect(link.compareDocumentPosition(alert)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(undoButton()).toBeNull();
      expect(document.activeElement).toBe(heading("Ordem do draft de 2027"));
      await expectNoA11yViolations(container);
    },
  );

  it("says nothing when `/` no longer shows that year, with focus on the order shown", async () => {
    drawLive(
      { order: order(2027, false), start: null },
      { order: order(2026, false), start: null },
    );
    await undo();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(heading("Ordem do draft de 2026"));
  });
});
