// Criteria 1 and 2 of docs/features/death-record.md, in the browser: the button, the
// dialog that records and what follows.
import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { STARTED } from "@/testing/captainRoom.harness";
import {
  alerts,
  button,
  dateField,
  dead,
  dialog,
  drawLists,
  escape,
  fill,
  hold,
  personField,
  press,
  queryButton,
  record,
  recordButton,
  recordCall,
  status,
  undoButton,
  withDeaths,
  setUpDeathRoom,
  PICKS,
} from "@/testing/deathRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";

setUpFakeDialog();
setUpDeathRoom();

const focused = () => document.activeElement;
const sentBy = (action: typeof recordCall) => [
  ...action.mock.calls[0][0].entries(),
];
const nameField = () => dialog()!.querySelector("select")!;
const offered = () =>
  [...nameField().querySelectorAll("optgroup option")].map(
    (each) => each.textContent,
  );
const itemOf = (name: string) =>
  [...document.querySelectorAll("li li")].find((item) =>
    item.firstElementChild!.textContent!.includes(name),
  )!;
const RELOAD =
  "Para ver mortes que os outros registraram, recarregue a página.";

describe("death-record criterion 1: where the button is", () => {
  it("is below the lists' heading and above the lists, with a ghost", () => {
    drawLists();
    const control = recordButton();
    expect(control.previousElementSibling!.textContent).toBe(
      "As quatro listas",
    );
    expect(control.querySelector("svg.lucide-ghost")).not.toBeNull();
    expect(document.body.textContent).toContain(RELOAD);
  });

  it("gives way to the sentence before the draft's year", () => {
    drawLists(withDeaths(), { open: false });
    expect(queryButton("Registrar morte")).toBeNull();
    expect(document.body.textContent).toContain(
      "As mortes de 2027 podem ser registradas a partir de 1º de janeiro.",
    );
  });

  it("is gone once all 20 deaths are recorded", () => {
    const all = Array.from({ length: 20 }, (_, index) => index + 1);
    drawLists(withDeaths({ deaths: dead(...all) }));
    expect(queryButton("Registrar morte")).toBeNull();
    expect(document.body.textContent).not.toContain("podem ser registradas");
  });
});

describe("death-record criterion 2: record a death", () => {
  it("opens with no one chosen, today's date, four groups and the reminder", async () => {
    drawLists();
    await press(recordButton());
    expect(personField().value).toBe("");
    expect(personField().selectedOptions[0].textContent).toBe(
      "Escolha um nome",
    );
    expect(dateField().value).toBe("2027-07-28");
    expect(dateField().type).toBe("date");
    expect([dateField().min, dateField().max]).toEqual([
      "2027-01-01",
      "2027-07-28",
    ]);
    expect(focused()).toBe(personField());
    const groups = [...nameField().querySelectorAll("optgroup")].map(
      (group) => [
        group.label,
        [...group.querySelectorAll("option")].map((each) => Number(each.value)),
      ],
    );
    expect(groups).toEqual([
      ["Caio", [1, 8, 9, 16, 17]],
      ["Ana", [2, 7, 10, 15, 18]],
      ["Duda", [3, 6, 11, 14, 19]],
      ["Bia", [4, 5, 12, 13, 20]],
    ]);
    expect(dialog()!.textContent).toContain("Quem subiu a lomba?");
    expect(dialog()!.textContent).toContain(
      "Confira a notícia antes: tem famoso que ressuscita no dia seguinte.",
    );
    expect(dialog()!.textContent).toContain(
      "O registro vale para os quatro, e dá para desfazer.",
    );
    expect(
      button("Registrar").querySelector("svg.lucide-ghost"),
    ).not.toBeNull();
    expect(recordCall).not.toHaveBeenCalled();
  });

  it.each([
    ["Voltar", () => press(button("Voltar"))],
    ["Escape", escape],
  ])("sends nothing on %s", async (_, leave) => {
    drawLists();
    await press(recordButton());
    fill(personField(), "1");
    await leave();
    expect(dialog()).toBeNull();
    expect(recordCall).not.toHaveBeenCalled();
    expect(focused()).toBe(recordButton());
    expect(alerts()).toEqual([]);
  });

  it("sends the year, the draft's moment, the turn and the date, and no more", async () => {
    drawLists();
    hold(recordCall);
    await record(8, "2027-03-02");
    expect(sentBy(recordCall)).toEqual([
      ["year", "2027"],
      ["startedAt", STARTED],
      ["number", "8"],
      ["date", "2027-03-02"],
    ]);
  });

  it("then shows the mark below the name, says so and no longer offers the name", async () => {
    const { page } = drawLists();
    const answer = hold(recordCall);
    await record(1);
    await answer(null, () => page(withDeaths({ deaths: dead(1) })));
    expect(dialog()).toBeNull();
    expect(status()).toBe("Morte registrada: Famoso 1, 28/07/2027.");
    expect(alerts()).toEqual([]);
    expect(itemOf("Famoso 1").textContent).toContain(
      "Subiu a lomba em 28/07/2027",
    );
    expect(focused()).toBe(recordButton());
    await press(recordButton());
    expect(offered()).not.toContain("Famoso 1");
    expect(offered()).toHaveLength(19);
  });

  it("leaves out a friend whose five names are all recorded", async () => {
    drawLists(withDeaths({ deaths: dead(1, 8, 9, 16, 17) }));
    await press(recordButton());
    const labels = [...nameField().querySelectorAll("optgroup")].map(
      (group) => group.label,
    );
    expect(labels).toEqual(["Ana", "Duda", "Bia"]);
  });

  it("keeps a name that looks like markup as text, in the select and the accessible names", async () => {
    const picks = ["<b>x</b>", ...PICKS.slice(1)];
    drawLists(withDeaths({ picks, deaths: dead(1) }));
    expect(undoButton("<b>x</b>")).toBeDefined();
    await press(undoButton("<b>x</b>"));
    expect(dialog()!.textContent).toContain("<b>x</b>");
    expect(document.querySelector("b")).toBeNull();
    await press(button("Voltar"));
    await press(recordButton());
    expect(offered()).not.toContain("<b>x</b>");
  });

  it("records the same pick when its name is corrected while the dialog is open", async () => {
    const { page } = drawLists();
    await press(recordButton());
    fill(personField(), "1");
    const picks = ["Famoso Um", ...PICKS.slice(1)];
    await act(async () => page(withDeaths({ picks })));
    hold(recordCall);
    await press(button("Registrar"));
    expect(sentBy(recordCall)).toContainEqual(["number", "1"]);
  });
});
