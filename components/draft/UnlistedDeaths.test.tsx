// Criteria 1, 2 and 4 of docs/features/unlisted-death.md, in the browser: the
// section, the button, the dialog that records, the list and the undo.
import { describe, expect, it } from "vitest";
import { STARTED } from "@/testing/captainRoom.harness";
import {
  button,
  dateField,
  dialog,
  escape,
  press,
  queryButton,
  undo,
  undoButton,
} from "@/testing/deathRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  add,
  addButton,
  addCall,
  drawSection,
  dropCall,
  holdUnlisted,
  JO,
  nameInput,
  namesShown,
  section,
  sectionStatus,
  setUpUnlistedRoom,
  TIM,
  UNLISTED_TEXTS,
  withUnlisted,
} from "@/testing/unlistedRoom.harness";

setUpFakeDialog();
setUpUnlistedRoom();

const focused = () => document.activeElement;
const sentBy = (action: typeof addCall) => [
  ...action.mock.calls[0][0].entries(),
];

describe("unlisted-death criterion 1: the section", () => {
  it("comes right after As quatro listas, with the sentence, button and empty text", () => {
    drawSection();
    const headings = [...document.querySelectorAll("h2")].map(
      (each) => each.textContent,
    );
    expect(headings.slice(-2)).toEqual(["As quatro listas", "Fora das listas"]);
    const [heading, sentence, control] = section().children;
    expect(heading.textContent).toBe("Fora das listas");
    expect(sentence.textContent).toBe(
      "Quem subiu a lomba sem estar em nenhuma lista. Não vale pontos.",
    );
    expect(control).toBe(addButton());
    expect(control.querySelector("svg.lucide-ghost")).not.toBeNull();
    expect(section().textContent).toContain(UNLISTED_TEXTS.none);
  });

  it.each([
    ["before the draft's year", withUnlisted(), false],
    [
      "with no records in the view",
      { ...withUnlisted(), unlisted: undefined },
      true,
    ],
  ])("is not there %s", (_, view, open) => {
    drawSection(view, { open });
    expect(queryButton("Registrar outra pessoa")).toBeNull();
    expect(document.body.textContent).not.toContain("Fora das listas");
  });

  it("shows each death's name, mark and Desfazer, in the order given", () => {
    drawSection(withUnlisted({ unlisted: [TIM, JO] }));
    expect(namesShown()).toEqual(["Tim Maia", "Jô Soares"]);
    expect(section().textContent).toContain("Subiu a lomba em 28/07/2027");
    expect(section().textContent).toContain("Subiu a lomba em 01/03/2027");
    expect(undoButton("Tim Maia").textContent).toBe("Desfazer");
    expect(undoButton("Tim Maia").dataset.unlistedUndo).toBe("Tim Maia");
    expect(section().textContent).not.toContain(UNLISTED_TEXTS.none);
  });

  it("keeps a name that looks like markup as text, in accessible names too", async () => {
    drawSection(
      withUnlisted({ unlisted: [{ name: "<b>x</b>", date: TIM.date }] }),
    );
    expect(namesShown()).toEqual(["<b>x</b>"]);
    await press(undoButton("<b>x</b>"));
    expect(dialog()!.textContent).toContain("<b>x</b>");
    expect(document.querySelector("b")).toBeNull();
  });
});

describe("unlisted-death criterion 2: record", () => {
  it("opens with an empty name, today's date and focus on the name", async () => {
    drawSection();
    await press(addButton());
    expect(dialog()!.textContent).toContain("Quem mais subiu a lomba?");
    expect(dialog()!.textContent).toContain("tem famoso que ressuscita");
    expect(nameInput().value).toBe("");
    expect(nameInput().type).toBe("text");
    expect(dateField().value).toBe("2027-07-28");
    expect([dateField().min, dateField().max]).toEqual([
      "2027-01-01",
      "2027-07-28",
    ]);
    expect(focused()).toBe(nameInput());
    expect(addCall).not.toHaveBeenCalled();
  });

  it.each([
    ["Voltar", () => press(button("Voltar"))],
    ["Escape", escape],
  ])("sends nothing on %s and returns to the button", async (_, leave) => {
    drawSection();
    await press(addButton());
    await leave();
    expect(dialog()).toBeNull();
    expect(addCall).not.toHaveBeenCalled();
    expect(focused()).toBe(addButton());
  });

  it("sends the year, the draft's moment, the cleaned name and the date, and no more", async () => {
    drawSection();
    holdUnlisted(addCall);
    await add("  Tim   Maia ");
    expect(sentBy(addCall)).toEqual([
      ["year", "2027"],
      ["startedAt", STARTED],
      ["name", "Tim Maia"],
      ["date", "2027-07-28"],
    ]);
  });

  it("then shows the name and says so, without a reload", async () => {
    const { page } = drawSection();
    const answer = holdUnlisted(addCall);
    await add();
    await answer(null, () => page(withUnlisted({ unlisted: [TIM] })));
    expect(dialog()).toBeNull();
    expect(namesShown()).toEqual(["Tim Maia"]);
    expect(sectionStatus()).toBe("Morte registrada: Tim Maia, 28/07/2027.");
    expect(focused()).toBe(addButton());
  });

  it("says the first spelling when the same person was already recorded", async () => {
    const { page } = drawSection();
    const answer = holdUnlisted(addCall);
    await add("JO SOARES", JO.date);
    await answer(null, () => page(withUnlisted({ unlisted: [JO] })));
    expect(sectionStatus()).toBe("Morte registrada: Jô Soares, 01/03/2027.");
  });
});

describe("unlisted-death criterion 4: undo", () => {
  const filled = () => withUnlisted({ unlisted: [TIM, JO] });

  it("shows the name, the date and that it is for the four", async () => {
    drawSection(filled());
    await press(undoButton("Jô Soares"));
    const text = dialog()!.textContent;
    expect(text).toContain("Desfazer este registro?");
    expect(text).toContain("Jô Soares");
    expect(text).toContain("Subiu a lomba em 01/03/2027");
    expect(text).toContain("O registro será apagado para os quatro.");
    expect(dropCall).not.toHaveBeenCalled();
  });

  it.each([
    ["Voltar", () => press(button("Voltar"))],
    ["Escape", escape],
  ])("erases nothing on %s, returning to its Desfazer", async (_, leave) => {
    drawSection(filled());
    await press(undoButton("Jô Soares"));
    await leave();
    expect(dialog()).toBeNull();
    expect(dropCall).not.toHaveBeenCalled();
    expect(focused()).toBe(undoButton("Jô Soares"));
  });

  it("sends the name and the date on screen", async () => {
    drawSection(filled());
    holdUnlisted(dropCall);
    await undo("Jô Soares");
    expect(sentBy(dropCall)).toEqual([
      ["year", "2027"],
      ["startedAt", STARTED],
      ["name", "Jô Soares"],
      ["date", "2027-03-01"],
    ]);
  });

  it("then removes it, says so and focuses the button that records", async () => {
    const { page } = drawSection(withUnlisted({ unlisted: [TIM] }));
    const answer = holdUnlisted(dropCall);
    await undo("Tim Maia");
    await answer(null, () => page(withUnlisted()));
    expect(dialog()).toBeNull();
    expect(sectionStatus()).toBe("Registro desfeito: Tim Maia.");
    expect(section().textContent).toContain(UNLISTED_TEXTS.none);
    expect(focused()).toBe(addButton());
  });
});
