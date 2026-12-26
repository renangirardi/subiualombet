// Criterion 6 of docs/features/pick-correction.md and its edge cases: a slow
// answer, a late one, and the next call in the same dialog.
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CorrectionResult } from "@/lib/draft/draftState";
import {
  AGAIN,
  action,
  answer,
  slow,
  endOpenCalls,
  board,
  draw,
  correct,
  save,
  back,
  dialog,
  alert,
  turnLine,
  focused,
  press,
  send,
  escape,
  TEXTS,
} from "@/testing/correctionBoard.harness";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import { useFakeNames } from "@/testing/pickList.harness";
import { NoDraft } from "./NoDraft";

describe("pick-correction criterion 6: a correction on its way", () => {
  useFakeDialog();
  useFakeNames();
  endOpenCalls();
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const wait = (ms: number) => act(async () => vi.advanceTimersByTime(ms));
  const arrive = (problem: CorrectionResult["problem"], page = () => {}) =>
    act(async () => {
      page();
      answer(problem);
    });
  const disabled = (element: HTMLElement) =>
    element.getAttribute("aria-disabled");

  it("is sent once, however often Salvar and Enter are pressed", async () => {
    draw(slow);
    await send();
    await press();
    expect(action).toHaveBeenCalledTimes(1);
    expect(disabled(save())).toBe("true");
  });

  it("holds the dialog for 10 seconds, then lets the friend leave", async () => {
    draw(slow);
    await send();
    await wait(9_999);
    expect(disabled(back())).toBe("true");
    fireEvent.click(back());
    expect(escape()).toBe(true);
    expect(dialog()).not.toBeNull();
    await wait(1);
    expect(disabled(back())).toBe("false");
    // Still on its way: nothing more is sent.
    await press();
    expect(action).toHaveBeenCalledTimes(1);
    fireEvent.click(back());
    expect(dialog()).toBeNull();
    expect(focused()).toBe(correct());
  });

  /** Sends, waits the 10 seconds and leaves the dialog. */
  async function leave() {
    const view = draw(slow);
    await send();
    await wait(10_000);
    fireEvent.click(back());
    return view;
  }

  it("does nothing on any Corrigir until the answer arrives", async () => {
    await leave();
    expect(disabled(correct())).toBe("true");
    fireEvent.click(correct());
    expect(dialog()).toBeNull();
    await arrive(null);
    expect(disabled(correct())).toBe("false");
    fireEvent.click(correct());
    expect(dialog()).not.toBeNull();
  });

  it.each(["name_taken", "changed", "failed"] as const)(
    "puts a late %s below the picked name of that turn, until a Corrigir is pressed",
    async (problem) => {
      const { container } = await leave();
      (document.activeElement as HTMLElement).blur();
      await arrive(problem);
      expect(dialog()).toBeNull();
      expect(screen.getAllByRole("alert")).toHaveLength(1);
      expect(alert()!.textContent).toBe(TEXTS[problem]);
      expect(alert()!.closest("li")).toBe(correct().closest("li"));
      expect(alert()!.previousElementSibling!.textContent).toBe("Pele");
      expect(alert()!.nextElementSibling).toBe(correct());
      // It was lost, so it goes to that turn's button.
      expect(focused()).toBe(correct());
      vi.useRealTimers();
      await expectNoA11yViolations(container);
      fireEvent.click(correct());
      expect(alert()).toBeNull();
    },
  );

  it.each(["name_taken", "failed", null] as const)(
    "does not move a focus that is elsewhere when a late %s arrives",
    async (problem) => {
      await leave();
      const link = screen.getByRole("link");
      link.focus();
      await arrive(problem);
      expect(focused()).toBe(link);
    },
  );

  it("moves a lost focus to the turn line for a late undone with a newer draft", async () => {
    const { show } = await leave();
    (document.activeElement as HTMLElement).blur();
    await arrive("undone", () => show(board({ startedAt: AGAIN })));
    expect(alert()!.textContent).toBe(TEXTS.undone);
    expect(focused()).toBe(turnLine());
  });

  it("moves a lost focus to the heading for a late undone without one", async () => {
    const { show } = await leave();
    (document.activeElement as HTMLElement).blur();
    await arrive("undone", () => show(<NoDraft year={2027} />));
    expect(alert()).toBeNull();
    expect(focused()).toBe(screen.getByRole("heading", { level: 1 }));
  });
});

// The dialog stays open on a problem, so the next call is on its way in the
// same dialog: it must be held as the first one was.
describe("pick-correction criterion 6: a second save after a slow one", () => {
  useFakeDialog();
  useFakeNames();
  endOpenCalls();
  afterEach(() => {
    vi.useRealTimers();
  });

  it("holds the dialog for 10 seconds again after a slow call failed in it", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    draw(slow);
    await send();
    await act(async () => vi.advanceTimersByTime(10_000));
    await act(async () => answer("failed"));
    expect(alert()!.textContent).toBe(TEXTS.failed);
    await press();
    expect(action).toHaveBeenCalledTimes(2);
    expect(back().getAttribute("aria-disabled")).toBe("true");
    expect(escape()).toBe(true);
    expect(dialog()).not.toBeNull();
  });
});
