import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeathDateField } from "./DeathDateField";

describe("DeathDateField", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // Already 29 July in UTC, still the 28th in São Paulo.
    vi.setSystemTime(new Date("2027-07-29T02:30:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const field = (year: number) => {
    render(<DeathDateField id="when" year={year} />);
    return screen.getByLabelText<HTMLInputElement>("Data da morte");
  };

  it("starts with today in São Paulo, limited to the year and to today", () => {
    const input = field(2027);
    expect(input.value).toBe("2027-07-28");
    expect([input.min, input.max]).toEqual(["2027-01-01", "2027-07-28"]);
    expect(input.name).toBe("date");
  });

  it("starts empty when today is not in the year", () => {
    const input = field(2026);
    expect(input.value).toBe("");
    expect(input.max).toBe("2026-12-31");
  });
});
