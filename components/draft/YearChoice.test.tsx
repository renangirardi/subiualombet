import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { YearChoice } from "./YearChoice";

function draw(years: number[], year: number) {
  const onChange = vi.fn();
  render(<YearChoice years={years} year={year} onChange={onChange} />);
  return onChange;
}
const radios = () => screen.getAllByRole("radio") as HTMLInputElement[];

describe("draft-order: the year choice", () => {
  it("is a group labelled 'Ano do draft', each radio named by its year", () => {
    draw([2027, 2026], 2027);
    expect(screen.getByRole("group", { name: "Ano do draft" })).toBeDefined();
    expect(screen.getByRole("radio", { name: "2026" })).toBeDefined();
    expect(screen.getByRole("radio", { name: "2027" })).toBeDefined();
  });

  it("lists the years in calendar order, the chosen one checked", () => {
    const years = [2027, 2026];
    draw(years, 2027);
    expect(radios().map((radio) => radio.value)).toEqual(["2026", "2027"]);
    expect(radios().map((radio) => radio.checked)).toEqual([false, true]);
    expect(years).toEqual([2027, 2026]);
  });

  it("uses one native radio group, so that the arrows move in it", () => {
    draw([2027, 2026], 2027);
    expect(radios().map((radio) => radio.name)).toEqual(["year", "year"]);
  });

  it("reports the year picked, as a number", () => {
    const onChange = draw([2027, 2026], 2027);
    fireEvent.click(screen.getByRole("radio", { name: "2026" }));
    expect(onChange.mock.calls).toEqual([[2026]]);
  });

  it("reports nothing when the chosen year is picked again", () => {
    const onChange = draw([2027, 2026], 2027);
    fireEvent.click(screen.getByRole("radio", { name: "2027" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("offers no year while disabled", () => {
    const onChange = vi.fn();
    render(
      <YearChoice
        years={[2027, 2026]}
        year={2027}
        disabled
        onChange={onChange}
      />,
    );
    expect(radios().map((radio) => radio.matches(":disabled"))).toEqual([
      true,
      true,
    ]);
    // `click()` is what a disabled control ignores; `fireEvent` goes round it.
    radios()[0].click();
    expect(onChange).not.toHaveBeenCalled();
  });
});
