// The answers of a correction (docs/features/pick-correction.md, "The request"):
// the message of each and where focus goes, on the board as the page draws it.
import { act, fireEvent, screen } from "@testing-library/react";
import { startTransition, use } from "react";
import { describe, expect, it } from "vitest";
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
  dialog,
  field,
  alert,
  turnLine,
  focused,
  sent,
  press,
  send,
  answers,
  TEXTS,
} from "@/testing/correctionBoard.harness";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import { NoDraft } from "./NoDraft";

describe("pick-correction: what follows each answer", () => {
  useFakeDialog();
  endOpenCalls();

  it.each(["name_taken", "changed"] as const)(
    "stays with the text and says %s, with focus on the field",
    async (problem) => {
      const { container } = draw(answers(problem));
      await send();
      expect(alert()!.textContent).toBe(TEXTS[problem]);
      expect(dialog()!.contains(alert())).toBe(true);
      expect(alert()!.nextElementSibling!.contains(save())).toBe(true);
      expect(field().value).toBe("Edson");
      expect(focused()).toBe(field());
      await expectNoA11yViolations(container);
    },
  );

  it.each([
    ["is refused", answers("failed")],
    ["never reaches the server", () => Promise.reject(new Error("offline"))],
  ])(
    "says failed when the call %s, with focus on Salvar correção",
    async (_, reply) => {
      const { container } = draw(reply);
      await send();
      expect(alert()!.textContent).toBe(TEXTS.failed);
      expect(field().value).toBe("Edson");
      expect(focused()).toBe(save());
      // It is not about the typed text.
      expect(field().getAttribute("aria-invalid")).toBeNull();
      await expectNoA11yViolations(container);
    },
  );

  it("shows the stored name after changed, and sends it as current", async () => {
    const { show } = draw(answers("changed"));
    await send("Pelê", () => show(board({ picks: ["Pelé", "Zico"] })));
    expect(dialog()!.textContent).toContain("Nome salvo:Pelé");
    expect(field().value).toBe("Pelê");
    action.mockResolvedValue({ problem: null });
    await press();
    expect(sent(1)).toMatchObject({ current: "Pelé", name: "Pelê" });
    expect(dialog()).toBeNull();
  });

  it("tells of a newer draft below the turn line, which takes focus", async () => {
    const { show, container } = draw(answers("undone"));
    await send("Edson", () => show(board({ startedAt: AGAIN })));
    expect(dialog()).toBeNull();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(alert()!.textContent).toBe(TEXTS.undone);
    expect(alert()!.previousElementSibling).toBe(turnLine());
    expect(focused()).toBe(turnLine());
    await expectNoA11yViolations(container);
  });

  it("says nothing and focuses the heading when there is no newer draft", async () => {
    const { show } = draw(answers("undone"));
    await send("Edson", () => show(<NoDraft year={2027} />));
    expect(dialog()).toBeNull();
    expect(alert()).toBeNull();
    expect(focused()).toBe(screen.getByRole("heading", { level: 1 }));
  });

  it("drops the message of a newer draft at the next Corrigir", async () => {
    const { show } = draw(answers("undone"));
    await send("Edson", () => show(board({ startedAt: AGAIN })));
    fireEvent.click(correct());
    expect(alert()).toBeNull();
  });

  // The action's answer comes with the page as it is now, which may take longer
  // to draw: the answer is shown with that page, not before it.
  it("keeps the dialog until the page sent with the answer is ready", async () => {
    let arrive!: () => void;
    const ready = new Promise<void>((resolve) => (arrive = resolve));
    function Arriving() {
      use(ready);
      return null;
    }
    const { show } = draw();
    action.mockImplementation(async () => {
      startTransition(() =>
        show(
          <>
            {board({ picks: ["Pelé", "Zico"] })}
            <Arriving />
          </>,
        ),
      );
      return { problem: null };
    });
    await send("Pelé");
    expect(dialog()).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Corrigir Pelé" })).toBeNull();
    await act(async () => arrive());
    expect(dialog()).toBeNull();
    expect(focused()).toBe(correct("Pelé"));
  });

  // A browser may close the dialog on its own, after the answer was taken and
  // before the dialog has left the page. That is not the friend going back.
  it("keeps focus on the turn line when the browser closes the dialog as undone lands", async () => {
    const { show } = draw(slow);
    await send();
    const box = dialog()!;
    await act(async () => {
      answer("undone");
      await new Promise((taken) => setTimeout(taken));
      expect(box.isConnected).toBe(true);
      box.removeAttribute("open");
      box.dispatchEvent(new Event("close"));
      show(board({ startedAt: AGAIN }));
    });
    expect(dialog()).toBeNull();
    expect(focused()).toBe(turnLine());
  });
});
