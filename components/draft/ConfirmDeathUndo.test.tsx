import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { ConfirmDeathUndo } from "./ConfirmDeathUndo";

setUpFakeDialog();

describe("ConfirmDeathUndo", () => {
  it("shows the record and confirms its undo", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDeathUndo
        name="Famoso 1"
        date="2027-07-28"
        pending={false}
        onConfirm={onConfirm}
        onBack={() => {}}
      />,
    );
    expect(screen.getByText("Subiu a lomba em 28/07/2027")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Sim, desfazer" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
