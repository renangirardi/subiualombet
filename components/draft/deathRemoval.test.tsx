// Criterion 4 of docs/features/death-record.md, in the browser: the undo.
import { describe, expect, it } from "vitest";
import { STARTED } from "@/testing/captainRoom.harness";
import {
  alerts,
  button,
  dead,
  dialog,
  drawLists,
  escape,
  hold,
  press,
  recordButton,
  recordCall,
  removeCall,
  status,
  undo,
  undoButton,
  withDeaths,
  setUpDeathRoom,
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

describe("death-record criterion 4: undo", () => {
  const marked = () => withDeaths({ deaths: dead(1) });

  it("shows the name, the mark and that it is for the four", async () => {
    drawLists(marked());
    expect(undoButton("Famoso 1").textContent).toBe("Desfazer");
    await press(undoButton("Famoso 1"));
    const text = dialog()!.textContent;
    expect(text).toContain("Desfazer este registro?");
    expect(text).toContain("Famoso 1");
    expect(text).toContain("Subiu a lomba em 28/07/2027");
    expect(text).toContain("O registro será apagado para os quatro.");
    expect(removeCall).not.toHaveBeenCalled();
  });

  it.each([
    ["Voltar", () => press(button("Voltar"))],
    ["Escape", escape],
  ])("erases nothing on %s, returning to Desfazer", async (_, leave) => {
    drawLists(marked());
    await press(undoButton("Famoso 1"));
    await leave();
    expect(dialog()).toBeNull();
    expect(removeCall).not.toHaveBeenCalled();
    expect(focused()).toBe(undoButton("Famoso 1"));
  });

  it("sends the date on screen with the turn", async () => {
    drawLists(withDeaths({ deaths: [{ number: 8, date: "2027-02-03" }] }));
    hold(removeCall);
    await undo("Famoso 8");
    expect(sentBy(removeCall)).toEqual([
      ["year", "2027"],
      ["startedAt", STARTED],
      ["number", "8"],
      ["date", "2027-02-03"],
    ]);
  });

  it("then removes the mark, says so and offers the name again", async () => {
    const { page } = drawLists(marked());
    const answer = hold(removeCall);
    await undo("Famoso 1");
    await answer(null, () => page(withDeaths()));
    expect(dialog()).toBeNull();
    expect(status()).toBe("Registro desfeito: Famoso 1.");
    expect(alerts()).toEqual([]);
    expect(document.body.textContent).not.toContain("Subiu a lomba");
    expect(focused()).toBe(recordButton());
    await press(recordButton());
    expect(offered()).toContain("Famoso 1");
  });
});
