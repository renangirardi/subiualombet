import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { PickOffer } from "./PickOffer";

describe("pick-from-list: the button to register", () => {
  it("says the registering failed, and registers again", async () => {
    const onRegister = vi.fn();
    const { container } = render(
      <PickOffer
        offer={{ kind: "register", name: "Gal" }}
        pending={false}
        failed
        onRegister={onRegister}
      />,
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Não foi possível cadastrar o nome. Tente novamente.",
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onRegister).toHaveBeenCalledWith("Gal");
    await expectNoA11yViolations(container);
  });
});
