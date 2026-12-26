// Criteria 1 and 2 of docs/features/name-removal.md on the screen: finding a
// name, and removing it from the confirmation to the page without it.
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  askAndConfirm,
  button,
  dialog,
  escape,
  listedNames,
  openNamesPage,
  press,
  remover,
  removers,
  search,
  searchField,
  searchStatus,
} from "@/testing/nameRemoval.harness";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

setUpFakeDialog();

const HINT = "Para remover um nome, busque por ele.";

describe("name-removal criterion 1: find it", () => {
  const expectPlainList = () => {
    expect(listedNames()).toEqual(["Pelé", "Pelle", "Zico"]);
    expect(removers()).toEqual([]);
    expect(searchStatus().textContent).toBe("");
  };

  it("lists the names with no `Remover` while there is no search", () => {
    openNamesPage();
    expectPlainList();
    expect(searchField().getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText(HINT).id).toBe(
      searchField().getAttribute("aria-describedby"),
    );
  });

  it("shows `Pelé` and `Pelle` for `PEL`, each with its button, and their count", () => {
    openNamesPage();
    search("PEL");
    expect(listedNames()).toEqual(["Pelé", "Pelle"]);
    expect(removers()).toEqual([remover("Pelé"), remover("Pelle")]);
    expect(searchStatus().textContent).toBe("2 nomes encontrados.");
  });

  it("takes each word on its own, whatever its accents, and counts one", () => {
    openNamesPage(["Gal Costa", "Pelé", "Zico"]);
    search("cós GA");
    expect(listedNames()).toEqual(["Gal Costa"]);
    expect(searchStatus().textContent).toBe("1 nome encontrado.");
  });

  it("shows no name and says so for `xyz`", () => {
    openNamesPage();
    search("xyz");
    expect(listedNames()).toEqual([]);
    expect(removers()).toEqual([]);
    expect(searchStatus().textContent).toBe("Nenhum nome encontrado.");
  });

  it("counts only spaces as no search", () => {
    openNamesPage();
    search("PEL");
    search("   ");
    expectPlainList();
  });

  it("has no search field with no name registered", () => {
    openNamesPage([]);
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByText(HINT)).toBeNull();
    screen.getByText("Ainda não há nomes cadastrados.");
  });
});

describe("name-removal criterion 2: remove it", () => {
  const ask = () => {
    search("PEL");
    press(remover("Pelle"));
  };

  it("asks first, showing the name, and sends nothing yet", () => {
    const page = openNamesPage();
    ask();
    expect(dialog()!.textContent).toContain(
      "PelleEle sai da lista dos quatro. As escolhas já feitas não mudam.",
    );
    expect(document.activeElement).toBe(button("Voltar"));
    expect(page.remove).not.toHaveBeenCalled();
  });

  it.each([
    ["`Voltar`", () => press(button("Voltar"))],
    ["Escape", escape],
  ])(
    "sends nothing on %s, and puts the focus back on that `Remover`",
    async (_, goBack) => {
      const page = openNamesPage();
      ask();
      goBack();
      await waitFor(() =>
        expect(document.activeElement).toBe(remover("Pelle")),
      );
      expect(dialog()).toBeNull();
      expect(page.remove).not.toHaveBeenCalled();
      expect(listedNames()).toEqual(["Pelé", "Pelle"]);
    },
  );

  it("sends the spelling on the screen, once, however often `Sim, remover` is pressed", async () => {
    const page = openNamesPage();
    ask();
    press(button("Sim, remover"));
    press(button("Sim, remover"));
    expect(page.remove).toHaveBeenCalledOnce();
    expect([...page.remove.mock.calls[0][0]]).toEqual([["name", "Pelle"]]);
    await page.removed("Pelle");
  });

  it("drops the name without a reload, keeping the search and saying which went", async () => {
    const page = openNamesPage();
    askAndConfirm("Pelle", "PEL");
    await page.removed("Pelle");
    await waitFor(() => expect(document.activeElement).toBe(searchField()));
    expect(dialog()).toBeNull();
    expect(listedNames()).toEqual(["Pelé"]);
    screen.getByRole("heading", { level: 2, name: "2 nomes cadastrados" });
    expect(searchField().value).toBe("PEL");
    expect(searchStatus().textContent).toBe(
      "1 nome encontrado.Nome removido: Pelle.",
    );
  });

  it("leaves the empty sentence and the message, in the same status, after the last name", async () => {
    const page = openNamesPage(["Pelle"]);
    const status = searchStatus();
    askAndConfirm("Pelle");
    await page.removed("Pelle");
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { level: 1, name: "Nomes de famosos" }),
      ),
    );
    screen.getByText("Ainda não há nomes cadastrados.");
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(searchStatus()).toBe(status);
    expect(status.textContent).toBe("Nome removido: Pelle.");
  });
});
