// docs/features/pick-correction.md, criterion 2: the dialog and what it sends.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CorrectionResult } from "@/lib/draft/draftState";
import {
  STARTED,
  AGAIN,
  action,
  pickAction,
  slow,
  endOpenCalls,
  board,
  draw,
  button,
  correct,
  save,
  back,
  dialog,
  field,
  alert,
  focused,
  sent,
  type,
  press,
  send,
  escape,
  answers,
  TEXTS,
} from "@/testing/correctionBoard.harness";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import { CorrectionDialog } from "./CorrectionDialog";
import { CorrectionProvider } from "./CorrectionProvider";
import { TurnCorrection } from "./TurnCorrection";

describe("pick-correction criterion 2: the dialog", () => {
  useFakeDialog();
  endOpenCalls();

  it("opens with the saved name and sends the correction", async () => {
    const reply = vi.fn<(data: FormData) => Promise<CorrectionResult>>();
    reply.mockResolvedValue({ problem: null });
    render(
      <CorrectionProvider action={reply}>
        <TurnCorrection
          year={2027}
          startedAt={STARTED}
          number={1}
          name="Pele"
        />
        <CorrectionDialog startedAt={STARTED} picks={["Pele"]} />
      </CorrectionProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Corrigir Pele" }));
    const field = screen.getByLabelText<HTMLInputElement>("Nome corrigido");
    expect(field.value).toBe("Pele");
    expect(document.activeElement).toBe(field);

    fireEvent.change(field, { target: { value: "  Pelé " } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Salvar correção" }));
    });

    expect(Object.fromEntries(reply.mock.calls[0][0].entries())).toEqual({
      year: "2027",
      startedAt: STARTED,
      number: "1",
      current: "Pele",
      name: "Pelé",
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the title, the saved name, the reminder and the two buttons", async () => {
    const { container } = draw();
    fireEvent.click(correct());
    const box = screen.getByRole("dialog", { name: "Corrigir a grafia" });
    const described = document.getElementById(
      box.getAttribute("aria-describedby")!,
    )!;
    expect([...described.children].map((each) => each.textContent)).toEqual([
      "Nome salvo:",
      "Pele",
      "Corrija só a grafia. Trocar de pessoa não vale.",
    ]);
    expect(field().value).toBe("Pele");
    expect(focused()).toBe(field());
    expect(alert()).toBeNull();
    await expectNoA11yViolations(container);
  });

  it("saves on Enter, which submits the form of its own button", async () => {
    draw();
    fireEvent.click(correct());
    type("  Pelé ");
    expect(save().getAttribute("type")).toBe("submit");
    expect(field().form!.contains(save())).toBe(true);
    await act(async () => {
      fireEvent.submit(field().form!);
    });
    expect(sent()).toEqual({
      year: "2027",
      startedAt: STARTED,
      number: "1",
      current: "Pele",
      name: "Pelé",
    });
    expect(dialog()).toBeNull();
  });

  it("closes, shows the new name and focuses its button after a saved correction", async () => {
    const { show } = draw();
    await send("Pelé", () => show(board({ picks: ["Pelé", "Zico"] })));
    expect(dialog()).toBeNull();
    expect(alert()).toBeNull();
    expect(screen.getByText("Pelé")).toBeDefined();
    expect(focused()).toBe(correct("Pelé"));
  });

  it.each([
    ["Voltar", () => void fireEvent.click(back())],
    ["Escape", () => void escape()],
    [
      "the browser closing it",
      () =>
        act(() => {
          const box = dialog()!;
          box.removeAttribute("open");
          box.dispatchEvent(new Event("close"));
        }),
    ],
  ])(
    "sends nothing on %s, focuses the button and drops what was typed",
    (_, leave) => {
      draw();
      fireEvent.click(correct());
      type("Edson");
      leave();
      expect(dialog()).toBeNull();
      expect(action).not.toHaveBeenCalled();
      expect(focused()).toBe(correct());
      fireEvent.click(correct());
      expect(field().value).toBe("Pele");
    },
  );

  it.each([
    ["the saved name", "Pele"],
    ["the saved name once cleaned", "  Pe\u200ble  "],
  ])("closes and sends nothing for %s", async (_, typed) => {
    draw();
    await send(typed);
    expect(dialog()).toBeNull();
    expect(action).not.toHaveBeenCalled();
    expect(focused()).toBe(correct());
  });

  it.each([
    ["an empty field", "", TEXTS.no_letter],
    ["punctuation only", "...", TEXTS.no_letter],
    ["81 characters", "a".repeat(81), TEXTS.too_long],
  ])(
    "says what is wrong with %s, in the dialog, and sends nothing",
    async (_, typed, message) => {
      const { container } = draw();
      await send(typed);
      expect(alert()!.textContent).toBe(message);
      expect(dialog()!.contains(alert())).toBe(true);
      // Right before the buttons.
      expect(alert()!.nextElementSibling!.contains(save())).toBe(true);
      expect(field().value).toBe(typed);
      expect(field().getAttribute("aria-invalid")).toBe("true");
      expect(field().getAttribute("aria-describedby")).toBe(alert()!.id);
      expect(action).not.toHaveBeenCalled();
      await expectNoA11yViolations(container);
    },
  );

  it("sends 80 characters", async () => {
    draw();
    await send("a".repeat(80));
    expect(sent().name).toBe("a".repeat(80));
  });

  it("drops the message of the text once a good name is sent", async () => {
    draw(slow);
    await send("...");
    type("Edson");
    await press();
    expect(alert()).toBeNull();
    expect(field().getAttribute("aria-invalid")).toBeNull();
  });

  it("opens without the message and text of the last time", async () => {
    draw(answers("failed"));
    await send();
    fireEvent.click(back());
    fireEvent.click(correct());
    expect(alert()).toBeNull();
    expect(field().value).toBe("Pele");
  });

  it("has no dialog for a draft that replaced the one it was opened on", () => {
    const { show } = draw();
    fireEvent.click(correct());
    show(board({ startedAt: AGAIN }));
    expect(dialog()).toBeNull();
  });

  it("leaves the pick field's text and message as they were", async () => {
    pickAction.mockReset().mockResolvedValue({ problem: "name_taken" });
    const own = { picks: ["A", "B", "C", "D", "E", "F", "G"], onTurn: true };
    const { show } = draw(answers(null), own);
    const pickField = () =>
      screen.getByLabelText<HTMLInputElement>("Nome da pessoa famosa");
    fireEvent.change(pickField(), { target: { value: "Gal" } });
    fireEvent.click(button("Escolher este nome"));
    await act(async () => {
      fireEvent.click(button("Confirmar escolha"));
    });
    const pickMessage = alert()!.textContent;
    fireEvent.click(correct("A"));
    expect(field().id).not.toBe(pickField().id);
    fireEvent.click(back());
    fireEvent.click(correct("A"));
    type("Á");
    await press(() =>
      show(board({ ...own, picks: ["Á", "B", "C", "D", "E", "F", "G"] })),
    );
    expect(pickField().value).toBe("Gal");
    expect(alert()!.textContent).toBe(pickMessage);
  });
});
