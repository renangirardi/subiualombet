// The confirmation of a correction (docs/features/correction-from-list.md).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import { ConfirmCorrection } from "./ConfirmCorrection";

describe("ConfirmCorrection", () => {
  useFakeDialog();

  it("shows the saved name and the new one, with focus on Voltar", async () => {
    const { container } = render(
      <ConfirmCorrection saved="Pele" chosen="Pelé" />,
    );
    const box = screen.getByRole("dialog", { name: "Salvar esta correção?" });
    const described = box.getAttribute("aria-describedby")!;
    const lines = [...document.getElementById(described)!.children];
    expect(lines.map((each) => each.textContent)).toEqual([
      "Nome salvo:",
      "Pele",
      "Nome novo:",
      "Pelé",
      "Corrija só a grafia. Trocar de pessoa não vale.",
    ]);
    const back = screen.getByRole("button", { name: "Voltar" });
    expect(document.activeElement).toBe(back);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Salvar correção" }),
    ).toBeTruthy();
    await expectNoA11yViolations(container);
  });
});
