import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SignedInView } from "./SignedInView";

describe("SignedInView", () => {
  it("runs sign-out when the button is pressed", async () => {
    const signOutAction = vi.fn(async () => {});
    render(
      <SignedInView
        greeting="Olá, Ana!"
        name="Ana"
        listPosition={0}
        buttonLabel="Sair"
        signOutAction={signOutAction}
      />,
    );
    expect(screen.getByRole("heading").textContent).toBe("Olá, Ana!");
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));
    await waitFor(() => expect(signOutAction).toHaveBeenCalledOnce());
  });

  it("shows a new photo address after the previous one failed", () => {
    const view = (photoUrl: string) => (
      <SignedInView
        greeting="Olá, Ana!"
        name="Ana"
        listPosition={0}
        photoUrl={photoUrl}
        buttonLabel="Sair"
        signOutAction={async () => {}}
      />
    );
    const { container, rerender } = render(view("https://example.com/a.png"));
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    rerender(view("https://example.com/b.png"));
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "https://example.com/b.png",
    );
  });
});
