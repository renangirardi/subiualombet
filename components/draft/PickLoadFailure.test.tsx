import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { PickLoadFailure } from "./PickLoadFailure";

describe("pick-from-list: names that did not load", () => {
  it("says so and asks again on the button", async () => {
    const onRetry = vi.fn();
    const { container } = render(<PickLoadFailure onRetry={onRetry} />);
    expect(screen.getByRole("alert").textContent).toBe(
      "Não foi possível carregar os nomes.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalledOnce();
    await expectNoA11yViolations(container);
  });
});
