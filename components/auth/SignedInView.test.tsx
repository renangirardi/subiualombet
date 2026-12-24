import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SignedInView } from "./SignedInView";

describe("SignedInView", () => {
  it("runs sign-out when the button is pressed", async () => {
    const signOutAction = vi.fn(async () => {});
    render(
      <SignedInView
        greeting="Olá, Ana!"
        buttonLabel="Sair"
        signOutAction={signOutAction}
      />,
    );
    expect(screen.getByRole("heading").textContent).toBe("Olá, Ana!");
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));
    await waitFor(() => expect(signOutAction).toHaveBeenCalledOnce());
  });
});
