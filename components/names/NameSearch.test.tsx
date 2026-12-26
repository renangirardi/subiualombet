import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { NameSearch } from "./NameSearch";

const props = {
  field: createRef<HTMLInputElement>(),
  search: "",
  found: null,
  outcome: null,
  astray: false,
  onChange: vi.fn(),
};

describe("name-removal: the search", () => {
  it("is tied to its hint and tells what is typed", () => {
    render(<NameSearch {...props} some />);
    const field = screen.getByRole("searchbox", { name: "Buscar um nome" });
    const hint = field.getAttribute("aria-describedby")!;
    expect(document.getElementById(hint)!.textContent).toBe(
      "Para remover um nome, busque por ele.",
    );
    fireEvent.change(field, { target: { value: "pel" } });
    expect(props.onChange).toHaveBeenCalledWith("pel");
  });

  it("keeps the status, and no field, with no name registered", () => {
    render(<NameSearch {...props} some={false} />);
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");
  });
});
