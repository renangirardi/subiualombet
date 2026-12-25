// Criteria 1, 2, 5 and 6 of docs/features/draft-undo.md: the undo button, its
// confirmation, the call and the message. Where focus goes when the page
// changes is in draftUndoFlows.test.tsx.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DraftId, UndoResult } from "@/lib/draft/draftState";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import { UndoDraft } from "./UndoDraft";

const FAILURE = "Não foi possível desfazer o sorteio. Tente novamente.";
const REPLACED =
  "O sorteio que você viu já foi desfeito. Esta ordem é de um novo sorteio.";
const DRAFT = { year: 2027, startedAt: "2027-01-05T12:00:00.000Z" };
const NEWER = { year: 2027, startedAt: "2027-01-05T12:00:00.001Z" };

const action = vi.fn<(data: FormData) => Promise<UndoResult>>();

const button = (name: string) => screen.getByRole("button", { name });
const undo = (year = 2027) => button(`Desfazer o sorteio de ${year}`);
const confirmButton = () => button("Sim, desfazer");
const focused = () => document.activeElement;
const sent = () =>
  action.mock.calls.map(([data]) => Object.fromEntries(data.entries()));

function draw(draft: DraftId | null = DRAFT) {
  action.mockReset().mockResolvedValue({ problem: null });
  const view = render(<UndoDraft draft={draft} action={action} />);
  const show = (next: DraftId | null) =>
    view.rerender(<UndoDraft draft={next} action={action} />);
  return { ...view, show };
}

async function undoAndConfirm() {
  fireEvent.click(undo());
  await act(async () => {
    fireEvent.click(confirmButton());
  });
}

const escape = () =>
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );

describe("draft-undo criterion 1: offered with the order", () => {
  useFakeDialog();

  it("shows one secondary button naming the year, with a back arrow", () => {
    draw();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(undo().className).toContain("secondary");
    const icon = undo().querySelector("svg")!;
    expect(icon.classList.contains("lucide-undo-2")).toBe(true);
    expect(icon.getAttribute("aria-hidden")).toBe("true");
  });

  it("draws nothing without an order", () => {
    expect(draw(null).container.innerHTML).toBe("");
  });
});

describe("draft-undo criterion 2: confirm, then undo", () => {
  useFakeDialog();

  it("names the year and what is lost, sending nothing yet", () => {
    draw();
    fireEvent.click(undo());
    const dialog = screen.getByRole("dialog", {
      name: "Desfazer o sorteio de 2027?",
      description:
        "A ordem será apagada para os quatro. Um novo sorteio dará outra. Desfaça apenas se o sorteio foi feito por engano.",
    });
    expect(dialog).toBeDefined();
    expect(confirmButton().querySelector(".lucide-undo-2")).not.toBeNull();
    expect(action).not.toHaveBeenCalled();
  });

  it.each([
    ["Voltar", () => fireEvent.click(button("Voltar"))],
    ["Escape", escape],
  ])("closes on %s, sending nothing", (_, close) => {
    draw();
    fireEvent.click(undo());
    close();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(focused()).toBe(undo());
    expect(action).not.toHaveBeenCalled();
  });

  it("sends the year and the moment of the draft, once, on confirm", async () => {
    draw();
    await undoAndConfirm();
    expect(sent()).toEqual([{ year: "2027", startedAt: DRAFT.startedAt }]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["a newer draft of the year", NEWER],
    ["another year's", { year: 2026, startedAt: NEWER.startedAt }],
    ["no order", null],
  ])(
    "keeps the draft it opened with when the page shows %s",
    async (_, next) => {
      const { show } = draw();
      fireEvent.click(undo());
      show(next);
      expect(
        screen.getByRole("dialog", { name: "Desfazer o sorteio de 2027?" }),
      ).toBeDefined();
      await act(async () => {
        fireEvent.click(confirmButton());
      });
      expect(sent()).toEqual([{ year: "2027", startedAt: DRAFT.startedAt }]);
    },
  );

  it("gives a newer draft another button, so focus does not slide onto it", () => {
    const { show } = draw();
    const old = undo();
    old.focus();
    show(NEWER);
    expect(undo()).not.toBe(old);
    expect(focused()).toBe(document.body);
  });
});

describe("draft-undo criterion 5: failures and waiting", () => {
  useFakeDialog();

  it.each([
    ["is refused", () => Promise.resolve({ problem: "failed" as const })],
    ["never reaches the server", () => Promise.reject(new Error("offline"))],
  ])(
    "shows the message by the button, focused, when it %s",
    async (_, answer) => {
      draw();
      action.mockImplementation(answer);
      await undoAndConfirm();
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toBe(FAILURE);
      expect(alert.nextElementSibling).toBe(undo());
      expect(focused()).toBe(undo());
    },
  );

  it("tells that the order is of a newer draft, and focuses its button", async () => {
    const { show } = draw();
    action.mockImplementation(async () => {
      show(NEWER);
      return { problem: "replaced" };
    });
    await undoAndConfirm();
    expect(screen.getByRole("alert").textContent).toBe(REPLACED);
    expect(focused()).toBe(undo());
  });

  it("drops the message when the button is pressed again", async () => {
    draw();
    action.mockResolvedValueOnce({ problem: "failed" });
    await undoAndConfirm();
    fireEvent.click(undo());
    fireEvent.click(button("Voltar"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["another year's order is shown", { year: 2026, startedAt: "x" }],
    ["no order is shown", null],
  ])(
    "says nothing of a failure when %s, then or later",
    async (_, next: DraftId | null) => {
      const { show } = draw();
      action.mockImplementation(async () => {
        show(next);
        return { problem: "failed" };
      });
      await undoAndConfirm();
      expect(screen.queryByRole("alert")).toBeNull();
      show(DRAFT);
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );

  it("sends only once however often it is confirmed while on its way", async () => {
    draw();
    let answer!: (result: UndoResult) => void;
    action.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await undoAndConfirm();
    fireEvent.click(confirmButton());
    fireEvent.click(button("Voltar"));
    escape();
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(confirmButton().getAttribute("aria-disabled")).toBe("true");
    expect(action).toHaveBeenCalledOnce();
    await act(async () => answer({ problem: null }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("lets Voltar leave after 10 seconds, sending nothing more until the answer", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      draw();
      let answer!: (result: UndoResult) => void;
      action.mockReturnValue(new Promise((resolve) => (answer = resolve)));
      await undoAndConfirm();
      await act(async () => vi.advanceTimersByTime(9_999));
      fireEvent.click(button("Voltar"));
      expect(screen.getByRole("dialog")).toBeDefined();
      await act(async () => vi.advanceTimersByTime(1));
      fireEvent.click(button("Voltar"));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(focused()).toBe(undo());
      expect(undo().getAttribute("aria-disabled")).toBe("true");
      // `disabled` would drop the focus it has just been given.
      expect(undo().hasAttribute("disabled")).toBe(false);
      fireEvent.click(undo());
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(action).toHaveBeenCalledOnce();
      await act(async () => answer({ problem: "failed" }));
      expect(screen.getByRole("alert").textContent).toBe(FAILURE);
      expect(undo().getAttribute("aria-disabled")).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("draft-undo criterion 6: accessibility", () => {
  useFakeDialog();

  it("has no violation in the button and in the confirmation", async () => {
    const { container } = draw();
    await expectNoA11yViolations(container);
    fireEvent.click(undo());
    expect(focused()).toBe(button("Voltar"));
    await expectNoA11yViolations(container);
  });

  it.each(["failed", "replaced"] as const)(
    "has no violation with the %s message",
    async (problem) => {
      const { container } = draw();
      action.mockResolvedValue({ problem });
      await undoAndConfirm();
      expect(screen.getByRole("alert")).toBeDefined();
      await expectNoA11yViolations(container);
    },
  );
});
