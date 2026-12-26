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
