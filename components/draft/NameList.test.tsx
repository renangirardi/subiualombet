// The dialog that picks and corrections share
// (docs/features/correction-from-list.md, "The list").
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useFakeDialog } from "@/testing/fakeDialog";
import { register, useFakeNames } from "@/testing/pickList.harness";
import { NameList } from "./NameList";

async function draw(intro?: string) {
  const onClose = vi.fn();
  render(
    <NameList
      title="Corrigir a grafia"
      intro={intro && <p>{intro}</p>}
      search=""
      onSearch={vi.fn()}
      picks={[]}
      onChoose={vi.fn()}
      onClose={onClose}
    />,
  );
  await act(async () => {});
  return { onClose };
}

describe("NameList", () => {
  useFakeDialog();
  useFakeNames();

  it("takes its title, and is described by what comes before the search", async () => {
    register("Pelé");
    await draw("Nome salvo:");
    const box = screen.getByRole("dialog", { name: "Corrigir a grafia" });
    const described = box.getAttribute("aria-describedby")!;
    expect(document.getElementById(described)!.textContent).toBe("Nome salvo:");
  });

  it("has no description without it", async () => {
    await draw();
    expect(screen.getByRole("dialog").hasAttribute("aria-describedby")).toBe(
      false,
    );
  });

  it("closes by Voltar", async () => {
    const { onClose } = await draw();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
