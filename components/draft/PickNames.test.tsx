import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { indexNames } from "@/lib/names/searchNames";
import { PickNames } from "./PickNames";

describe("pick-from-list: the names", () => {
  it("marks a picked name, which can have focus and chooses nothing", async () => {
    const onChoose = vi.fn();
    const { container } = render(
      <PickNames
        names={indexNames(["Elis Regina", "Pelé"])}
        picked={new Set(["pele"])}
        onChoose={onChoose}
      />,
    );
    const taken = screen.getByRole("button", { name: "Pelé Já escolhido" });
    expect(taken.getAttribute("aria-disabled")).toBe("true");
    taken.focus();
    expect(document.activeElement).toBe(taken);
    fireEvent.click(taken);
    expect(onChoose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Elis Regina" }));
    expect(onChoose).toHaveBeenCalledWith("Elis Regina");
    await expectNoA11yViolations(container);
  });
});
