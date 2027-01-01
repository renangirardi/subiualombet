import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { RecordDeathDialog } from "./RecordDeathDialog";

setUpFakeDialog();

describe("RecordDeathDialog", () => {
  it("sends nothing while no one is chosen", () => {
    const onSave = vi.fn();
    render(
      <RecordDeathDialog
        year={2027}
        groups={[]}
        pending={false}
        failed={false}
        onSave={onSave}
        onBack={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Registrar" }));
    expect(screen.getByRole("alert").textContent).toBe(
      "Escolha quem subiu a lomba.",
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it("goes back when the browser closes the dialog by itself", async () => {
    const onBack = vi.fn();
    render(
      <RecordDeathDialog
        year={2027}
        groups={[]}
        pending={false}
        failed={false}
        onSave={() => {}}
        onBack={onBack}
      />,
    );
    screen.getByRole<HTMLDialogElement>("dialog").close();
    await vi.waitFor(() => expect(onBack).toHaveBeenCalledOnce());
  });
});

describe("extra-round criterion 4: the date of an extra name", () => {
  const groups = [
    {
      position: 4,
      friend: "Bia",
      names: [
        { number: 4, name: "Dercy" },
        { number: 21, name: "Jô", pickedOn: "2027-02-05" },
      ],
    },
  ];

  /** Sends the form with this name and date, on 28 July 2027. */
  function send(number: number, date: string) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-07-28T15:00:00Z"));
    const onSave = vi.fn();
    render(
      <RecordDeathDialog
        year={2027}
        groups={groups}
        pending={false}
        failed={false}
        onSave={onSave}
        onBack={() => {}}
      />,
    );
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: String(number) },
    });
    fireEvent.change(screen.getByLabelText(/data/i), {
      target: { value: date },
    });
    fireEvent.click(screen.getByRole("button", { name: "Registrar" }));
    vi.useRealTimers();
    return onSave;
  }

  it("says the day of the pick and sends nothing for the day before", () => {
    const onSave = send(21, "2027-02-04");
    expect(screen.getByRole("alert").textContent).toBe(
      "Esta pessoa foi escolhida em 05/02/2027. A data não pode ser anterior.",
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it.each([
    ["the day of the pick", 21, "2027-02-05"],
    ["a name of the first five rounds", 4, "2027-01-01"],
  ])("sends %s", (_, number, date) => {
    expect(send(number, date)).toHaveBeenCalledWith({ number, date });
  });
});
