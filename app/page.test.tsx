import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import HomePage from "./page";

describe("HomePage", () => {
  it("has a heading and no accessibility violation", async () => {
    const { container } = render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1 })).toBeDefined();
    await expectNoA11yViolations(container);
  });
});
