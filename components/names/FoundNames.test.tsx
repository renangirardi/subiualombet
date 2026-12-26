import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { indexNames } from "@/lib/names/searchNames";
import { FoundNames } from "./FoundNames";

const props = {
  list: createRef<HTMLUListElement>(),
  names: indexNames(["Pelle"]),
  busy: false,
  failed: null,
  onRemove: vi.fn(),
};

describe("name-removal: the names found", () => {
  it("has no button without a search", () => {
    render(<FoundNames {...props} searching={false} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("gives the name and the button pressed", () => {
    render(<FoundNames {...props} searching />);
    const button = screen.getByRole("button", { name: "Remover Pelle" });
    fireEvent.click(button);
    expect(props.onRemove).toHaveBeenCalledWith("Pelle", button);
  });
});
