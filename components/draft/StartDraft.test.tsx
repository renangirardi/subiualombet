// Criteria 3 and 6 of docs/features/draft-order.md: the year, the button, the
// confirmation, the failure and where focus goes.
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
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

const action = vi.fn<(data: FormData) => Promise<StartResult>>();

const button = (name: string) => screen.getByRole("button", { name });
const start = (year = 2027) => button(`Sortear a ordem de ${year}`);
const confirmButton = () => button("Confirmar sorteio");
const focused = () => document.activeElement;
const sentYears = () => action.mock.calls.map(([data]) => data.getAll("year"));

function draw(years = [2027, 2026]) {
  action.mockReset().mockResolvedValue(DONE);
  return render(<StartDraft years={years} action={action} />);
}

/** Press the start button, then confirm, and let the answer arrive. */
async function startAndConfirm(year = 2027) {
  fireEvent.click(start(year));
  await act(async () => {
    fireEvent.click(confirmButton());
  });
}

/** The section as the page sends it anew together with the answer. */
function drawLive(next: DraftState, answer: StartResult = DONE) {
  function Live() {
    const [state, setState] = useState<DraftState>({
      order: null,
      start: { kind: "ready", years: [2027, 2026] },
    });
    return (
      <DraftSection
        state={state}
        startAction={async () => {
          setState(next);
          return answer;
        }}
        undoAction={async () => ({ problem: null })}
      />
    );
  }
  render(<Live />);
}

describe("draft-order criterion 3: confirm, then start", () => {
  useFakeDialog();

  it("draws nothing without a year to start", () => {
    expect(draw([]).container.innerHTML).toBe("");
  });

  it("offers one year with no choice to make", () => {
    draw([2027]);
    expect(screen.queryByRole("radio")).toBeNull();
    expect(start()).toBeDefined();
  });

  it("preselects the first year and names the button after the one picked", () => {
    draw();
    expect(start(2027)).toBeDefined();
    fireEvent.click(screen.getByRole("radio", { name: "2026" }));
    expect(start(2026)).toBeDefined();
  });

  it("asks about the chosen year, sending nothing yet", () => {
    draw();
    fireEvent.click(screen.getByRole("radio", { name: "2026" }));
    fireEvent.click(start(2026));
    expect(
      screen.getByRole("dialog", { name: "Sortear a ordem do draft de 2026?" }),
    ).toBeDefined();
    expect(action).not.toHaveBeenCalled();
  });

  it("returns to the same choice on Voltar, sending nothing", () => {
    draw();
    fireEvent.click(screen.getByRole("radio", { name: "2026" }));
    fireEvent.click(start(2026));
    fireEvent.click(button("Voltar"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(start(2026)).toBeDefined();
    expect(action).not.toHaveBeenCalled();
  });

  it.each([2027, 2026])("sends the year %i once on confirm", async (year) => {
    draw();
    fireEvent.click(screen.getByRole("radio", { name: String(year) }));
    await startAndConfirm(year);
    expect(sentYears()).toEqual([[String(year)]]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("falls back to the first year when the picked one is no longer offered", () => {
    const { rerender } = draw();
    fireEvent.click(screen.getByRole("radio", { name: "2026" }));
    rerender(<StartDraft years={[2027]} action={action} />);
    expect(start(2027)).toBeDefined();
  });

  it("sends only once however often it is confirmed while on its way", async () => {
    draw();
    let answer!: (result: StartResult) => void;
    action.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await startAndConfirm();
    fireEvent.click(confirmButton());
    fireEvent.click(button("Voltar"));
    expect(action).toHaveBeenCalledOnce();
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(confirmButton().getAttribute("aria-disabled")).toBe("true");
    await act(async () => answer(DONE));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("draft-order: a start that fails", () => {
  useFakeDialog();

  it.each([
    ["is refused", () => Promise.resolve(FAILED)],
    ["never reaches the server", () => Promise.reject(new Error("offline"))],
  ])("shows the message by the button when it %s", async (_, answer) => {
    draw();
    fireEvent.click(screen.getByRole("radio", { name: "2026" }));
    action.mockImplementation(answer);
    await startAndConfirm(2026);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe(FAILURE);
    expect(alert.nextElementSibling).toBe(start(2026));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(focused()).toBe(start(2026));
  });

  it("drops the message when the start is pressed again", async () => {
    draw();
    action.mockResolvedValueOnce(FAILED);
    await startAndConfirm();
    fireEvent.click(start());
    fireEvent.click(button("Voltar"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("explains with no message when the start is no longer possible", async () => {
    drawLive(
      { order: null, start: { kind: "waiting", names: [], missing: 4 } },
      FAILED,
    );
    await startAndConfirm();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Faltam 4 amigos.")).toBeDefined();
    await waitFor(() =>
      expect(focused()).toBe(screen.getByRole("heading", { level: 2 })),
    );
  });
});

describe("draft-order criterion 6: focus follows the confirmation", () => {
  useFakeDialog();

  it("takes no focus when the section first appears", () => {
    draw();
    expect(focused()).toBe(document.body);
  });

  it("moves to Voltar as it opens", () => {
    draw();
    fireEvent.click(start());
    expect(focused()).toBe(button("Voltar"));
  });

  it.each([
    ["Voltar", () => fireEvent.click(button("Voltar"))],
    [
      "Escape",
      () =>
        fireEvent(
          screen.getByRole("dialog"),
          new Event("cancel", { cancelable: true }),
        ),
    ],
    [
      "the browser",
      async () => {
        const dialog = screen.getByRole("dialog") as HTMLDialogElement;
        await act(async () => {
          dialog.close();
          await new Promise((resolve) => setTimeout(resolve));
        });
      },
    ],
  ])("returns to the start button when %s closes it", async (_, closeIt) => {
    draw();
    fireEvent.click(start());
    await closeIt();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(focused()).toBe(start());
  });

  it("moves to the order's heading once the order replaces the start", async () => {
    drawLive({ order: ORDER, start: null });
    await startAndConfirm();
    const heading = screen.getByRole("heading", {
      name: "Ordem do draft de 2027",
    });
    await waitFor(() => expect(focused()).toBe(heading));
  });

  it("returns to the start button when another year can still be started", async () => {
    drawLive({
      order: { ...ORDER, year: 2026 },
      start: { kind: "ready", years: [2027] },
    });
    await startAndConfirm(2027);
    await waitFor(() => expect(focused()).toBe(start(2027)));
  });
});
