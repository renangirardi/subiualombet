// Criterion 3 of docs/features/unlisted-death.md, in the browser: what the dialog
// checks before sending.
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { UNLISTED_TEXTS } from "@/testing/unlistedRoom.harness";
import { RecordUnlistedDialog } from "./RecordUnlistedDialog";

setUpFakeDialog();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-07-28T15:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
});

type Props = Partial<Parameters<typeof RecordUnlistedDialog>[0]>;

function draw(props: Props = {}) {
  const onSave = vi.fn();
  render(
    <RecordUnlistedDialog
      year={2027}
      pending={false}
      refused={null}
      onSave={onSave}
      onBack={() => {}}
      {...props}
    />,
  );
  return onSave;
}

const name = () => screen.getByLabelText<HTMLInputElement>("Nome");
const date = () => screen.getByLabelText<HTMLInputElement>("Data da morte");
const press = () =>
  fireEvent.click(screen.getByRole("button", { name: "Registrar" }));
const said = () => screen.getByRole("alert").textContent;

function send(typed: string, day?: string) {
  fireEvent.change(name(), { target: { value: typed } });
  if (day !== undefined) {
    fireEvent.change(date(), { target: { value: day } });
  }
  press();
}

describe("RecordUnlistedDialog", () => {
  it.each([
    ["an empty name", "", UNLISTED_TEXTS.noLetter],
    ["a name with no letter or number", "...", UNLISTED_TEXTS.noLetter],
    ["a name of 81 characters", "a".repeat(81), UNLISTED_TEXTS.tooLong],
  ])("says what is wrong with %s and sends nothing", (_, typed, message) => {
    const onSave = draw();
    send(typed);
    expect(said()).toBe(message);
    expect(onSave).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(name());
    expect(name().getAttribute("aria-invalid")).toBe("true");
    expect(name().getAttribute("aria-describedby")).toBe(
      screen.getByRole("alert").id,
    );
    expect(date().hasAttribute("aria-invalid")).toBe(false);
  });

  it("sends a name of 80 characters", () => {
    const onSave = draw();
    send("a".repeat(80));
    expect(onSave).toHaveBeenCalledWith({
      name: "a".repeat(80),
      date: "2027-07-28",
    });
  });

  it.each([
    ["no date", "", "Escreva a data completa, com dia, mês e ano."],
    ["a date before the year", "2026-12-31", "A data precisa ser de 2027."],
    ["a date after the year", "2028-01-01", "A data precisa ser de 2027."],
    ["tomorrow", "2027-07-29", "Essa data ainda não chegou."],
  ])("says what is wrong with %s and sends nothing", (_, day, message) => {
    const onSave = draw();
    send("Tim Maia", day);
    expect(said()).toBe(message);
    expect(onSave).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(date());
    expect(date().getAttribute("aria-invalid")).toBe("true");
    expect(name().hasAttribute("aria-invalid")).toBe(false);
  });

  it.each([
    ["31 December 2027 at 23:59", "2028-01-01T02:59:00Z", "2027-12-31"],
    ["1 January 2028 at 00:00", "2028-01-01T03:00:00Z", ""],
  ])("starts, on %s in São Paulo, with the date %j", (_, moment, day) => {
    vi.setSystemTime(new Date(moment));
    draw();
    expect(date().value).toBe(day);
    expect(date().max).toBe("2027-12-31");
  });

  it("says a name is on a list, inside, at the name", () => {
    draw({ refused: "on_list" });
    expect(said()).toBe(UNLISTED_TEXTS.onList);
    expect(name().getAttribute("aria-invalid")).toBe("true");
  });

  it("says a failure without blaming a field", () => {
    draw({ refused: "failed" });
    expect(said()).toBe("Não foi possível registrar a morte. Tente novamente.");
    expect(name().hasAttribute("aria-invalid")).toBe(false);
    expect(date().hasAttribute("aria-invalid")).toBe(false);
  });

  it("sends nothing while a request is on its way", () => {
    const onSave = draw({ pending: true });
    send("Tim Maia");
    expect(onSave).not.toHaveBeenCalled();
  });
});
