// Criteria 1 and 2 of docs/features/correction-from-list.md, on the draft's
// live page: the list, the confirmation and the other spelling.
import { act, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  boardOf,
  button,
  correctAction,
  correctionField,
  dialog,
  drawLive,
  focused,
  holdAction,
  namesAction,
  newName,
  press,
  queryButton,
  savedName,
  search,
  setUpFakeRoute,
  tick,
} from "@/testing/liveDraft.harness";
import { register } from "@/testing/pickList.harness";
import { alert, listed, offered } from "@/testing/pickRegister.harness";

setUpFakeDialog();
setUpFakeRoute();

const QUESTION = "Salvar esta correção?";
const confirmation = () => screen.queryByRole("dialog", { name: QUESTION });
const list = () => screen.queryByRole("dialog", { name: "Corrigir a grafia" });
const spellingLabel = (name: string) => `Usar a grafia “${name}”`;
const escape = () =>
  act(async () => {
    fireEvent(dialog()!, new Event("cancel", { cancelable: true }));
  });

/** Caio's board: his picks are turns 1 and 8. */
const picked = (first: string, ...others: string[]) =>
  boardOf({ picks: [first, ...others] });

/** The page with these names registered, and the list of pick 1 open. */
async function correcting(names: string[], board = picked("Pelle", "Zico")) {
  register(...names);
  const view = drawLive(board);
  await press(`Corrigir ${board!.picks[0]}`);
  return view;
}

describe("correction-from-list criterion 1: choose and confirm", () => {
  const NAMES = ["Pelle", "Pelé", "Zico"];

  it("opens the list with the saved name focused and selected, its only text field", async () => {
    await correcting(NAMES);
    const field = correctionField();
    expect(field.value).toBe("Pelle");
    expect(focused()).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 5]);
    expect(screen.getAllByRole("textbox")).toEqual([field]);
    const described = list()!.getAttribute("aria-describedby")!;
    expect(document.getElementById(described)!.textContent).toBe(
      "Nome salvo:PelleCorrija só a grafia. Trocar de pessoa não vale.",
    );
  });

  it.each(["Pelle Nome salvo", "Zico Já escolhido"])(
    "marks %j with the search empty, and pressing it does nothing",
    async (name) => {
      await correcting(NAMES);
      search("");
      expect(listed()).toEqual([
        "Pelle Nome salvo",
        "Pelé",
        "Zico Já escolhido",
      ]);
      expect(button(name).getAttribute("aria-disabled")).toBe("true");
      await press(name);
      expect(list()).not.toBeNull();
      expect(confirmation()).toBeNull();
      expect(correctAction).not.toHaveBeenCalled();
    },
  );

  it("does not mark another spelling of the pick being corrected as picked", async () => {
    await correcting(["Pele"], picked("Pelé", "Zico"));
    search("");
    expect(listed()).toEqual(["Pele"]);
    expect(button("Pele").getAttribute("aria-disabled")).toBeNull();
    await press("Pele");
    expect(newName()).toBe("Pele");
  });

  it("confirms the pressed name, sending nothing until saved, and focuses Corrigir of the new name", async () => {
    const view = await correcting(NAMES);
    search("");
    await press("Pelé");
    // The list's `close` event arrives later, and must close nothing.
    await tick(0);
    expect(savedName()).toBe("Pelle");
    expect(newName()).toBe("Pelé");
    expect(focused()).toBe(button("Voltar"));
    expect(screen.getAllByRole("dialog")).toEqual([confirmation()]);
    expect(correctAction).not.toHaveBeenCalled();
    const answer = holdAction(correctAction);
    await press("Salvar correção");
    await answer(null, () => view.page(picked("Pelé", "Zico")));
    expect(Object.fromEntries(correctAction.mock.calls[0][0])).toMatchObject({
      number: "1",
      current: "Pelle",
      name: "Pelé",
    });
    expect(dialog()).toBeNull();
    expect(focused()).toBe(button("Corrigir Pelé"));
  });

  it.each([
    ["Voltar", "the list", null, () => press("Voltar")],
    ["Escape", "the list", null, escape],
    ["Voltar", "the confirmation", "Pelé", () => press("Voltar")],
    ["Escape", "the confirmation", "Pelé", escape],
  ] as const)(
    "%s in %s sends nothing, focuses Corrigir and drops the search",
    async (_, __, chosen, leave) => {
      await correcting(NAMES);
      search("Pel");
      if (chosen) await press(chosen);
      await leave();
      expect(dialog()).toBeNull();
      expect(focused()).toBe(button("Corrigir Pelle"));
      expect(correctAction).not.toHaveBeenCalled();
      await press("Corrigir Pelle");
      expect(correctionField().value).toBe("Pelle");
    },
  );

  it("does nothing on Enter in the search", async () => {
    await correcting(NAMES);
    const field = correctionField();
    expect(field.form).toBeNull();
    fireEvent.keyDown(field, { key: "Enter" });
    expect(list()).not.toBeNull();
    expect(confirmation()).toBeNull();
    expect(correctAction).not.toHaveBeenCalled();
  });

  it("goes from the list to the confirmation in Strict Mode too", async () => {
    register("Pelé");
    drawLive(picked("Pelle"), { strict: true });
    await press("Corrigir Pelle");
    search("");
    await press("Pelé");
    await tick(0);
    expect(newName()).toBe("Pelé");
  });
});

describe("correction-from-list criterion 2: another spelling", () => {
  it.each([
    ["Pele", "Pelé"],
    ["O’Neil", "O'Neil"],
    ["Pele", "PELE"],
    ["Jean–Luc", "Jean-Luc"],
  ])(
    "offers %s as %s with its hint, and confirms the text as typed",
    async (saved, typed) => {
      await correcting([saved], picked(saved));
      search(typed);
      const hint = button(spellingLabel(typed)).getAttribute(
        "aria-describedby",
      )!;
      expect(document.getElementById(hint)!.textContent).toBe(
        `Muda só esta escolha. Na lista, o nome continua “${saved}”.`,
      );
      expect(offered()).toBeNull();
      await press(spellingLabel(typed));
      expect(savedName()).toBe(saved);
      expect(newName()).toBe(typed);
      await press("Salvar correção");
      expect(correctAction.mock.calls[0][0].get("name")).toBe(typed);
      expect(namesAction).not.toHaveBeenCalled();
    },
  );

  it("puts the button after the names found", async () => {
    await correcting(["Pele", "Pele Junior"], picked("Pele"));
    search("Pelé");
    const names = within(dialog()!).getByRole("list");
    expect(listed()).toEqual(["Pele Nome salvo", "Pele Junior"]);
    expect(
      names.compareDocumentPosition(button(spellingLabel("Pelé"))) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("brings the registered spelling back by choosing it in the list", async () => {
    await correcting(["Pele"], picked("Pelé"));
    search("");
    await press("Pele");
    expect(newName()).toBe("Pele");
  });

  it.each([
    ["empty", ""],
    ["no letter or number", "..."],
    ["exactly the saved name", "Pele"],
    ["another registered name", "zico"],
  ])("offers no button for a text that is %s", async (_, typed) => {
    await correcting(["Pele", "Zico"], picked("Pele"));
    search(typed);
    expect(queryButton(spellingLabel(typed))).toBeNull();
    expect(offered()).toBeNull();
    expect(alert()).toBeNull();
  });
});
