// The undo within the section (docs/features/draft-undo.md, criteria 2 and 6):
// the page that arrives with each answer, and where focus goes then.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { startTransition, useState } from "react";
import { describe, expect, it } from "vitest";
import type {
  DraftState,
  StartResult,
  UndoResult,
} from "@/lib/draft/draftState";
import { useFakeDialog } from "@/testing/fakeDialog";
import { DraftSection } from "./DraftSection";

const STARTED = "2027-01-05T12:00:00.000Z";
const players = [{ position: 1, name: "Ana", imageUrl: null, listPosition: 0 }];
const order = (year: number) => ({
  year,
  startedAt: STARTED,
  players,
  hasPicks: false,
});
const ready = (...years: number[]) => ({ kind: "ready" as const, years });
const waiting = { kind: "waiting" as const, names: [], missing: 4 };

const button = (name: string) => screen.getByRole("button", { name });
const heading = (name: string) => screen.getByRole("heading", { name });
const focused = () => document.activeElement;

async function press(name: string, confirm: string) {
  fireEvent.click(button(name));
  await act(async () => {
    fireEvent.click(button(confirm));
  });
}
const undo = (year: number) =>
  press(`Desfazer o sorteio de ${year}`, "Sim, desfazer");

type Answers = {
  undone?: [DraftState, UndoResult?];
  started?: [DraftState, StartResult?];
};

/** The section, which each action sends anew together with its answer. */
function drawLive(first: DraftState, answers: Answers) {
  const live: { show: (state: DraftState) => void } = { show: () => {} };
  function Live() {
    const [state, setState] = useState(first);
    live.show = setState;
    const answer = <T,>(next: DraftState, result: T) => {
      startTransition(() => setState(next));
      return Promise.resolve(result);
    };
    return (
      <DraftSection
        state={state}
        startAction={() => {
          const [next, result = { failed: false }] = answers.started!;
          return answer(next, result);
        }}
        undoAction={() => {
          const [next, result = { problem: null }] = answers.undone!;
          return answer(next, result);
        }}
      />
    );
  }
  render(<Live />);
  return (state: DraftState) => act(async () => live.show(state));
}

describe("draft-undo criterion 6: focus after an undo", () => {
  useFakeDialog();

  it.each<[string, DraftState, DraftState]>([
    [
      "the start takes the place of the order",
      { order: order(2027), start: null },
      { order: null, start: ready(2027, 2028) },
    ],
    [
      "the other year's order takes its place",
      { order: order(2027), start: null },
      { order: order(2026), start: ready(2027) },
    ],
    [
      "the other year could already be started",
      { order: order(2027), start: ready(2028) },
      { order: null, start: ready(2027, 2028) },
    ],
    [
      "someone is now missing",
      { order: order(2027), start: null },
      { order: null, start: waiting },
    ],
  ])("moves to 'Sorteio da ordem' when %s", async (_, first, next) => {
    drawLive(first, { undone: [next] });
    await undo(2027);
    expect(focused()).toBe(heading("Sorteio da ordem"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("moves to the shown order's heading when there is no start", async () => {
    drawLive(
      { order: order(2027), start: null },
      { undone: [{ order: order(2026), start: null }] },
    );
    await undo(2027);
    expect(focused()).toBe(heading("Ordem do draft de 2026"));
  });

  it("moves to 'Sorteio da ordem' when an answer arrives after Voltar", async () => {
    let resolve!: (result: UndoResult) => void;
    const arrival = new Promise<UndoResult>((done) => (resolve = done));
    let show!: (state: DraftState) => void;
    function Live() {
      const [state, setState] = useState<DraftState>({
        order: order(2027),
        start: null,
      });
      show = setState;
      return (
        <DraftSection
          state={state}
          startAction={async () => ({ failed: false })}
          undoAction={async () => {
            const result = await arrival;
            startTransition(() =>
              show({ order: null, start: ready(2027, 2028) }),
            );
            return result;
          }}
        />
      );
    }
    render(<Live />);
    await undo(2027);
    // The browser closes the dialog by itself, as on a third Escape.
    const dialog = screen.getByRole("dialog") as HTMLDialogElement;
    await act(async () => {
      dialog.close();
      await new Promise((done) => setTimeout(done));
    });
    expect(focused()).toBe(button("Desfazer o sorteio de 2027"));
    await act(async () => resolve({ problem: null }));
    expect(focused()).toBe(heading("Sorteio da ordem"));
  });
});

describe("draft-undo criterion 2: undo and start again", () => {
  useFakeDialog();

  it("offers the start after an undo, and the new order has its own undo", async () => {
    const before = { order: order(2027), start: null };
    drawLive(before, {
      undone: [{ order: null, start: ready(2027, 2028) }],
      started: [before],
    });
    await undo(2027);
    expect(screen.queryByRole("button", { name: /Desfazer/ })).toBeNull();
    await press("Sortear a ordem de 2027", "Confirmar sorteio");
    expect(button("Desfazer o sorteio de 2027")).toBeDefined();
    expect(focused()).toBe(heading("Ordem do draft de 2027"));
  });
});

// Two behaviors of the start of draft-order that the undo made reachable.
describe("draft-undo: the start after a year is offered again", () => {
  useFakeDialog();

  it("does not bring back a start failure once nothing could be started", async () => {
    const offered = { order: null, start: ready(2027, 2028) };
    const show = drawLive(offered, {
      started: [offered, { failed: true }],
    });
    await press("Sortear a ordem de 2027", "Confirmar sorteio");
    expect(screen.getByRole("alert")).toBeDefined();
    await show({ order: order(2027), start: null });
    await show(offered);
    expect(button("Sortear a ordem de 2027")).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("preselects the suggested year again after the picked one was started", async () => {
    const offered = { order: null, start: ready(2027, 2028) };
    const show = drawLive(offered, {});
    fireEvent.click(screen.getByRole("radio", { name: "2028" }));
    // 2028 is started, then undone.
    await show({ order: order(2028), start: ready(2027) });
    await show(offered);
    const radio = screen.getByRole<HTMLInputElement>("radio", { name: "2027" });
    expect(radio.checked).toBe(true);
    expect(button("Sortear a ordem de 2027")).toBeDefined();
  });
});
