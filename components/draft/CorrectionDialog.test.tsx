// docs/features/pick-correction.md, criterion 2: the dialog and what it sends.
import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  STARTED,
  AGAIN,
  action,
  pickAction,
  slow,
  choose,
  endOpenCalls,
  board,
  draw,
  button,
  correct,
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
import {
  chooseFromList,
  openList,
  register,
  searchField,
  useFakeNames,
} from "@/testing/pickList.harness";

describe("pick-correction criterion 2: the dialog", () => {
  useFakeDialog();
  useFakeNames();
  endOpenCalls();

  it("sends the correction on Salvar", async () => {
    draw();
    await send("  Pelé ");
    expect(sent()).toEqual({
      year: "2027",
      startedAt: STARTED,
      number: "1",
      current: "Pele",
      name: "Pelé",
    });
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

  it("chooses nothing on Enter, and saves by its own button", async () => {
    draw();
    fireEvent.click(correct());
    type("  Pelé ");
    expect(field().form).toBeNull();
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(screen.queryByText("Salvar esta correção?")).toBeNull();
    expect(action).not.toHaveBeenCalled();
    fireEvent.click(back());
    await send("  Pelé ");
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
  ])("never sends %s", async (_, typed) => {
    register("Pele");
    draw();
    await act(async () => {
      fireEvent.click(correct());
    });
    type(typed);
    await act(async () => {
      fireEvent.click(button("Pele Nome salvo"));
    });
    expect(screen.queryByText("Salvar esta correção?")).toBeNull();
    expect(action).not.toHaveBeenCalled();
  });

  it.each([
    ["an empty field", "", null],
    ["punctuation only", "...", null],
    ["81 characters", "a".repeat(81), TEXTS.too_long],
  ])(
    "sends nothing for %s, and says only what cannot be registered",
    async (_, typed, message) => {
      const { container } = draw();
      await act(async () => {
        fireEvent.click(correct());
      });
      type(typed);
      expect(alert()?.textContent ?? null).toBe(message);
      expect(screen.queryByRole("button", { name: /^Cadastrar/ })).toBeNull();
      expect(field().value).toBe(typed);
      expect(action).not.toHaveBeenCalled();
      await expectNoA11yViolations(container);
    },
  );

  it("sends 80 characters", async () => {
    draw();
    await send("a".repeat(80));
    expect(sent().name).toBe("a".repeat(80));
  });

  it("drops the message of an answer once a correction is sent", async () => {
    draw(answers("failed"));
    await send();
    action.mockImplementation(slow);
    await press();
    expect(alert()).toBeNull();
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

  it("leaves the search text and the pick's message as they were", async () => {
    pickAction.mockReset().mockResolvedValue({ problem: "name_taken" });
    const own = { picks: ["A", "B", "C", "D", "E", "F", "G"], onTurn: true };
    const { show } = draw(answers(null), own);
    await chooseFromList("Gal");
    await act(async () => {
      fireEvent.click(button("Confirmar escolha"));
    });
    const pickMessage = alert()!.textContent;
    fireEvent.click(correct("A"));
    expect(field().id).not.toBe(button("Escolher um nome").id);
    fireEvent.click(back());
    await choose("Á", "A");
    await press(() =>
      show(board({ ...own, picks: ["Á", "B", "C", "D", "E", "F", "G"] })),
    );
    expect(alert()!.textContent).toBe(pickMessage);
    await openList();
    expect(searchField().value).toBe("Gal");
  });
});
