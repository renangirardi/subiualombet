import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { SignedOutView } from "./SignedOutView";

const props = { heading: "Título", buttonLabel: "Entrar" };

describe("SignedOutView", () => {
  it("shows no alert without a message and runs sign-in once", async () => {
    const signInAction = vi.fn(async () => {});
    render(
      <SignedOutView {...props} message={null} signInAction={signInAction} />,
    );
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    await waitFor(() => expect(signInAction).toHaveBeenCalledOnce());
  });

  it("announces the message, without accessibility violations", async () => {
    const { container } = render(
      <SignedOutView
        {...props}
        message="Aviso"
        signInAction={async () => {}}
      />,
    );
    expect(screen.getByRole("alert").textContent).toBe("Aviso");
    await expectNoA11yViolations(container);
  });
});
