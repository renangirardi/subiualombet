// Criterion 6 of docs/features/name-removal.md: the automated accessibility
// checks of the page in each state, and the edge case of a name that is markup.
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  alerts,
  askAndConfirm,
  button,
  dialog,
  openNamesPage,
  press,
  remover,
  search,
  searchStatus,
} from "@/testing/nameRemoval.harness";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

setUpFakeDialog();

describe("name-removal criterion 6: usable", () => {
  it.each([
    ["results", "pel", "2 nomes encontrados."],
    ["no result", "xyz", "Nenhum nome encontrado."],
  ])("has no violation with %s", async (_, text, count) => {
    const { container } = openNamesPage();
    search(text);
    expect(searchStatus().textContent).toBe(count);
    await expectNoA11yViolations(container);
  });

  it("has no violation on the confirmation", async () => {
    const { container } = openNamesPage();
    search("pel");
    press(remover("Pelle"));
    expect(dialog()).not.toBeNull();
    await expectNoA11yViolations(container);
  });

  it("has no violation with the message of a removal", async () => {
    const page = openNamesPage();
    askAndConfirm("Pelle");
    await page.removed("Pelle");
    expect(searchStatus().textContent).toContain("Nome removido: Pelle.");
    await expectNoA11yViolations(page.container);
  });

  it("has no violation with the failure below its name", async () => {
    const page = openNamesPage();
    askAndConfirm("Pelle");
    await page.failed();
    expect(alerts()).toHaveLength(1);
    await expectNoA11yViolations(page.container);
  });

  it("has no violation with the empty list after the last name", async () => {
    const page = openNamesPage(["Pelle"]);
    askAndConfirm("Pelle");
    await page.removed("Pelle");
    screen.getByText("Ainda não há nomes cadastrados.");
    await expectNoA11yViolations(page.container);
  });

  it("shows a name that is markup as text: button, dialog and message", async () => {
    const page = openNamesPage(["<b>x</b>"]);
    search("x");
    press(remover("<b>x</b>"));
    expect(dialog()!.textContent).toContain("<b>x</b>");
    press(button("Sim, remover"));
    await page.removed("<b>x</b>");
    expect(searchStatus().textContent).toBe("Nome removido: <b>x</b>.");
    expect(page.container.querySelector("b")).toBeNull();
  });
});
