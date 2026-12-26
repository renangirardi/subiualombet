import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { NameList } from "./NameList";

describe("name-removal: the list and its search", () => {
  it("shows the names found, and drops the last message as it changes", async () => {
    const onSearch = vi.fn();
    render(
      <NameList
        names={["Pelle", "Zico"]}
        heading={createRef<HTMLHeadingElement>()}
        field={createRef<HTMLInputElement>()}
        list={createRef<HTMLUListElement>()}
        busy={false}
        outcome={null}
        onSearch={onSearch}
        onRemove={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "PEL" },
    });
    await screen.findByRole("button", { name: "Remover Pelle" });
    expect(screen.getByRole("status").textContent).toBe("1 nome encontrado.");
    expect(screen.queryByText("Zico")).toBeNull();
    expect(onSearch).toHaveBeenCalled();
  });
});
