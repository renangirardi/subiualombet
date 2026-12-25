// Criterion 2 of docs/features/draft-picks.md: the field, what it refuses before
// asking, and the confirmation. What follows an answer is in
// PickProvider.test.tsx.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PickResult } from "@/lib/draft/draftState";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import { PickField } from "./PickField";
import { PickProvider } from "./PickProvider";

const STARTED = "2027-01-05T12:00:00.000Z";
const NO_LETTER = "Escreva um nome com pelo menos uma letra ou número.";
const TOO_LONG = "O nome pode ter no máximo 80 caracteres.";

const action = vi.fn<(data: FormData) => Promise<PickResult>>();

const button = (name: string) => screen.getByRole("button", { name });
const choose = () => button("Escolher este nome");
const field = () =>
  screen.getByLabelText<HTMLInputElement>("Nome da pessoa famosa");
const sent = () =>
  action.mock.calls.map(([data]) => Object.fromEntries(data.entries()));

function draw() {
  action.mockReset().mockResolvedValue({ problem: null });
  return render(
    <PickProvider action={action}>
      <PickField year={2027} startedAt={STARTED} number={3} />
    </PickProvider>,
  );
}

function type(text: string) {
  fireEvent.change(field(), { target: { value: text } });
  fireEvent.click(choose());
}

describe("draft-picks criterion 2: confirm, then save", () => {
  useFakeDialog();

  it.each([
    ["an empty field", "", NO_LETTER],
    ["punctuation only", "...", NO_LETTER],
    ["81 characters", "a".repeat(81), TOO_LONG],
  ])("says what is wrong with %s, asking nothing", (_, text, message) => {
    draw();
    type(text);
    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(action).not.toHaveBeenCalled();
  });

  it("asks about the name as it will be saved, sending nothing yet", async () => {
    const { container } = draw();
    type("  Pelé   Silva ");
    expect(
      screen.getByRole("dialog", {
        name: "Confirmar esta escolha?",
        description: "Pelé Silva Confira se está escrito certo.",
      }),
    ).toBeDefined();
    expect(action).not.toHaveBeenCalled();
    await expectNoA11yViolations(container);
  });

  it("closes on Voltar, keeping the typed text", () => {
    draw();
    type("  Pelé ");
    fireEvent.click(button("Voltar"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(field().value).toBe("  Pelé ");
    expect(document.activeElement).toBe(choose());
    expect(action).not.toHaveBeenCalled();
  });

  it("sends the draft, the turn and the clean name, once, on confirm", async () => {
    draw();
    type("  Pelé ");
    await act(async () => {
      fireEvent.click(button("Confirmar escolha"));
    });
    expect(sent()).toEqual([
      { year: "2027", startedAt: STARTED, number: "3", name: "Pelé" },
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
