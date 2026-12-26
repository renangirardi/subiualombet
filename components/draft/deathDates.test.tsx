// Criterion 3 of docs/features/death-record.md, in the dialog: the dates it takes.
import { describe, expect, it, vi } from "vitest";
import {
  alerts,
  button,
  dateField,
  drawLists,
  fill,
  hold,
  personField,
  press,
  record,
  recordButton,
  recordCall,
  setUpDeathRoom,
} from "@/testing/deathRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";

setUpFakeDialog();
setUpDeathRoom();

const focused = () => document.activeElement;
const sentBy = (action: typeof recordCall) => [
  ...action.mock.calls[0][0].entries(),
];

describe("death-record criterion 3: the date in the dialog", () => {
  it.each([
    ["", "Escreva a data completa, com dia, mês e ano."],
    ["2026-12-31", "A data precisa ser de 2027."],
    ["2028-01-01", "A data precisa ser de 2027."],
    ["2027-07-29", "Essa data ainda não chegou."],
  ])("shows its message for %j and sends nothing", async (date, message) => {
    drawLists();
    await record(1, date);
    expect(alerts()).toEqual([message]);
    expect(focused()).toBe(dateField());
    expect(dateField().getAttribute("aria-invalid")).toBe("true");
    expect(dateField().getAttribute("aria-describedby")).toBe(screenAlert().id);
    expect(personField().hasAttribute("aria-invalid")).toBe(false);
    // Before the dialog's buttons.
    expect(
      screenAlert().nextElementSibling!.contains(button("Registrar")),
    ).toBe(true);
    expect(recordCall).not.toHaveBeenCalled();
  });

  const screenAlert = () => document.querySelector('[role="alert"]')!;

  it("asks for the person first, with focus on that field", async () => {
    drawLists();
    await press(recordButton());
    fill(dateField(), "");
    await press(button("Registrar"));
    expect(alerts()).toEqual(["Escolha quem subiu a lomba."]);
    expect(focused()).toBe(personField());
    expect(personField().getAttribute("aria-invalid")).toBe("true");
    expect(recordCall).not.toHaveBeenCalled();
  });

  it.each(["2027-01-01", "2027-07-28"])("sends %s", async (date) => {
    drawLists();
    hold(recordCall);
    await record(1, date);
    expect(sentBy(recordCall)).toContainEqual(["date", date]);
  });

  it("starts with the 28th at 23:30 in São Paulo, already the 29th in UTC, and refuses the 29th", async () => {
    vi.setSystemTime(new Date("2027-07-29T02:30:00Z"));
    drawLists();
    await press(recordButton());
    expect(dateField().value).toBe("2027-07-28");
    expect(dateField().max).toBe("2027-07-28");
    fill(personField(), "1");
    fill(dateField(), "2027-07-29");
    await press(button("Registrar"));
    expect(alerts()).toEqual(["Essa data ainda não chegou."]);
    expect(recordCall).not.toHaveBeenCalled();
  });

  it("starts with no date in 2028, and takes 31 December 2027", async () => {
    vi.setSystemTime(new Date("2028-03-01T15:00:00Z"));
    drawLists();
    await press(recordButton());
    expect(dateField().value).toBe("");
    expect(dateField().max).toBe("2027-12-31");
    fill(personField(), "1");
    fill(dateField(), "2027-12-31");
    hold(recordCall);
    await press(button("Registrar"));
    expect(sentBy(recordCall)).toContainEqual(["date", "2027-12-31"]);
  });

  it("computes today as the dialog opens, on a page left open past midnight", async () => {
    drawLists();
    vi.setSystemTime(new Date("2027-07-29T03:00:00Z"));
    await press(recordButton());
    expect(dateField().value).toBe("2027-07-29");
  });
});
