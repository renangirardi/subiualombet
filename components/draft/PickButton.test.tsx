// Criterion 2 of docs/features/draft-picks.md, chosen from the list since
// docs/features/pick-from-list.md: what is refused before asking, and the
// confirmation. What follows an answer is in PickProvider.test.tsx.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PickResult } from "@/lib/draft/draftState";
import { cleanPickName } from "@/lib/draft/pickName";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import {
  chooseFromList,
  openList,
  register,
  search,
  searchField as field,
  useFakeNames,
} from "@/testing/pickList.harness";
import { PickButton } from "./PickButton";
import { PickProvider } from "./PickProvider";

const STARTED = "2027-01-05T12:00:00.000Z";
const TOO_LONG = "O nome pode ter no máximo 80 caracteres.";

const action = vi.fn<(data: FormData) => Promise<PickResult>>();

const button = (name: string) => screen.getByRole("button", { name });
const choose = () => button("Escolher um nome");
const sent = () =>
  action.mock.calls.map(([data]) => Object.fromEntries(data.entries()));

function draw() {
  action.mockReset().mockResolvedValue({ problem: null });
  return render(
    <PickProvider action={action} addNames={vi.fn()}>
      <PickButton year={2027} startedAt={STARTED} number={3} picks={[]} />
    </PickProvider>,
  );
}

/** Searches this text in the list and presses the registered name it finds. */
const type = (text: string) => chooseFromList(nameOf(text), text);

const nameOf = (text: string) => {
  const cleaned = cleanPickName(text);
  return cleaned.problem === null ? cleaned.name : text;
};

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
  useFakeNames();

  it.each([
    ["an empty search", "", null],
    ["punctuation only", "...", null],
    ["81 characters", "a".repeat(81), TOO_LONG],
  ])("asks nothing for %s", async (_, text, message) => {
    draw();
    await openList();
    search(text);
    expect(screen.queryByRole("alert")?.textContent ?? null).toBe(message);
    expect(screen.queryByText("Confirmar esta escolha?")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Cadastrar/ })).toBeNull();
    expect(action).not.toHaveBeenCalled();
  });

  it("asks about the name as it will be saved, sending nothing yet", async () => {
    const { container } = draw();
    await type("  Pelé   Silva ");
    expect(
      screen.getByRole("dialog", {
        name: "Confirmar esta escolha?",
        description: "Pelé Silva Confira se está escrito certo.",
      }),
    ).toBeDefined();
    expect(action).not.toHaveBeenCalled();
    await expectNoA11yViolations(container);
  });

  it("closes on Voltar, keeping the typed text", async () => {
    draw();
    await type("  Pelé ");
    fireEvent.click(button("Voltar"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(choose());
    await openList();
    expect(field().value).toBe("  Pelé ");
    expect(action).not.toHaveBeenCalled();
  });

  it("sends the draft, the turn and the clean name, once, on confirm", async () => {
    draw();
    await type("  Pelé ");
    await confirm();
    expect(sent()).toEqual([
      { year: "2027", startedAt: STARTED, number: "3", name: "Pelé" },
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // jsdom submits no form on Enter. A browser would, so there must be none
  // around the search field, and Enter itself is checked by hand.
  it("chooses nothing when Enter is pressed in the search", async () => {
    draw();
    register("Pelé");
    await openList();
    search("  Pelé ");
    expect(field().closest("form")).toBeNull();
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(screen.queryByText("Confirmar esta escolha?")).toBeNull();
    expect(action).not.toHaveBeenCalled();
  });

  it("closes on Escape, keeping the typed text", async () => {
    draw();
    await type("  Pelé ");
    escape();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(choose());
    await openList();
    expect(field().value).toBe("  Pelé ");
    expect(action).not.toHaveBeenCalled();
  });

  it.each([
    ["80 characters", "a".repeat(80)],
    ["80 characters of two code units each", "𝐀".repeat(80)],
  ])("asks about a name of %s, and sends it whole", async (_, name) => {
    draw();
    await type(name);
    expect(screen.queryByRole("alert")).toBeNull();
    await confirm();
    expect(sent()).toMatchObject([{ name }]);
  });

  it("drops the message of the last name when the search changes", async () => {
    draw();
    await openList();
    search("a".repeat(81));
    expect(screen.getByRole("alert")).toBeDefined();
    search("Gal");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(field().getAttribute("aria-invalid")).toBeNull();
    expect(field().getAttribute("aria-describedby")).toBeNull();
  });

  it.each([
    ["no_letter", "...", 0],
    ["too_long", "a".repeat(81), 1],
  ])("has no violation in the list for %s", async (_, text, messages) => {
    const { container } = draw();
    await openList();
    search(text);
    expect(screen.queryAllByRole("alert")).toHaveLength(messages);
    await expectNoA11yViolations(container);
  });

  it("shows markup typed as a name as text", async () => {
    draw();
    await type("<b>x</b>");
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("<b>x</b>");
    expect(dialog.querySelector("b")).toBeNull();
  });

  it("marks both of its buttons with the check mark", async () => {
    draw();
    await type("Gal");
    for (const each of [choose(), button("Confirmar escolha")]) {
      const icon = each.querySelector("svg")!;
      expect(icon.classList.contains("lucide-check")).toBe(true);
      expect(icon.getAttribute("aria-hidden")).toBe("true");
    }
  });
});

describe("draft-picks criterion 6: a pick on its way", () => {
  useFakeDialog();
  useFakeNames();

  it("is sent once however often it is confirmed, and holds the confirmation", async () => {
    draw();
    const answer = unanswered();
    await type("Gal");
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
      await type("Gal");
      await confirm();
      await act(async () => vi.advanceTimersByTime(9_999));
      fireEvent.click(button("Voltar"));
      expect(screen.getByRole("dialog")).toBeDefined();
      await act(async () => vi.advanceTimersByTime(1));
      fireEvent.click(button("Voltar"));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(choose());
      expect(choose().getAttribute("aria-disabled")).toBe("true");
      // `disabled` would drop the focus it has just been given.
      expect(choose().hasAttribute("disabled")).toBe(false);
      await type("Elis");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(action).toHaveBeenCalledOnce();
      await answer({ problem: "failed" });
      expect(screen.getByRole("alert").textContent).toBe(
        "Não foi possível salvar a escolha. Tente novamente.",
      );
      expect(choose().getAttribute("aria-disabled")).toBe("false");
      // The search text is there on reopening.
      await openList();
      expect(field().value).toBe("Gal");
    } finally {
      vi.useRealTimers();
    }
  });
});
