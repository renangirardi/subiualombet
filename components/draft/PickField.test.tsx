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

const escape = () =>
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );

async function confirm() {
  await act(async () => {
    fireEvent.click(button("Confirmar escolha"));
  });
}

/** Keeps the call on its way until the returned function answers it. */
function unanswered() {
  let answer!: (result: PickResult) => void;
  action.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  return (result: PickResult) => act(async () => answer(result));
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

  // jsdom submits no form on Enter. A browser does, through the form's one
  // submit button, so both are checked here and Enter itself by hand.
  it("opens the confirmation when the form is submitted, as Enter does", () => {
    draw();
    fireEvent.change(field(), { target: { value: "  Pelé " } });
    const form = field().closest("form")!;
    expect([...form.querySelectorAll("button")]).toEqual([choose()]);
    expect(choose().getAttribute("type")).toBe("submit");
    fireEvent.submit(form);
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(document.activeElement).toBe(button("Voltar"));
    expect(action).not.toHaveBeenCalled();
  });

  it("closes on Escape, keeping the typed text", () => {
    draw();
    type("  Pelé ");
    escape();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(field().value).toBe("  Pelé ");
    expect(document.activeElement).toBe(choose());
    expect(action).not.toHaveBeenCalled();
  });

  it.each([
    ["80 characters", "a".repeat(80)],
    ["80 characters of two code units each", "𝐀".repeat(80)],
  ])("asks about a name of %s, and sends it whole", async (_, name) => {
    draw();
    type(name);
    expect(screen.queryByRole("alert")).toBeNull();
    await confirm();
    expect(sent()).toMatchObject([{ name }]);
  });

  it("drops the message of the last name when the button is pressed again", () => {
    draw();
    type("...");
    expect(screen.getByRole("alert")).toBeDefined();
    type("Gal");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(field().getAttribute("aria-invalid")).toBeNull();
    expect(field().getAttribute("aria-describedby")).toBeNull();
  });

  it.each([
    ["no_letter", "..."],
    ["too_long", "a".repeat(81)],
  ])("ties the %s message to the field, accessibly", async (_, text) => {
    const { container } = draw();
    type(text);
    const described = field().getAttribute("aria-describedby")!;
    expect(document.getElementById(described)).toBe(screen.getByRole("alert"));
    await expectNoA11yViolations(container);
  });

  it("shows markup typed as a name as text", () => {
    draw();
    type("<b>x</b>");
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("<b>x</b>");
    expect(dialog.querySelector("b")).toBeNull();
  });

  it("marks both of its buttons with the check mark", () => {
    draw();
    type("Gal");
    for (const each of [choose(), button("Confirmar escolha")]) {
      const icon = each.querySelector("svg")!;
      expect(icon.classList.contains("lucide-check")).toBe(true);
      expect(icon.getAttribute("aria-hidden")).toBe("true");
    }
  });
});

describe("draft-picks criterion 6: a pick on its way", () => {
  useFakeDialog();

  it("is sent once however often it is confirmed, and holds the confirmation", async () => {
    draw();
    const answer = unanswered();
    type("Gal");
    await confirm();
    fireEvent.click(button("Confirmar escolha"));
    fireEvent.click(button("Voltar"));
    escape();
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(button("Confirmar escolha").getAttribute("aria-disabled")).toBe(
      "true",
    );
    expect(action).toHaveBeenCalledOnce();
    await answer({ problem: null });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("lets Voltar leave after 10 seconds, sending nothing more until the answer", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      draw();
      const answer = unanswered();
      type("Gal");
      await confirm();
      await act(async () => vi.advanceTimersByTime(9_999));
      fireEvent.click(button("Voltar"));
      expect(screen.getByRole("dialog")).toBeDefined();
      await act(async () => vi.advanceTimersByTime(1));
      fireEvent.click(button("Voltar"));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(choose());
      expect(field().value).toBe("Gal");
      expect(choose().getAttribute("aria-disabled")).toBe("true");
      // `disabled` would drop the focus it has just been given.
      expect(choose().hasAttribute("disabled")).toBe(false);
      type("Elis");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(action).toHaveBeenCalledOnce();
      await answer({ problem: "failed" });
      expect(screen.getByRole("alert").textContent).toBe(
        "Não foi possível salvar a escolha. Tente novamente.",
      );
      expect(choose().getAttribute("aria-disabled")).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });
});
