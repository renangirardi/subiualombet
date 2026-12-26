// Criterion 5 of docs/features/name-removal.md: each row of the answer table and
// the rules below it, with their messages and focus.
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  alerts,
  askAndConfirm,
  button,
  dialog,
  escape,
  listedNames,
  openNamesPage,
  press,
  remover,
  search,
  searchField,
  searchStatus,
} from "@/testing/nameRemoval.harness";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

setUpFakeDialog();

const FAILED = "Não foi possível remover o nome. Tente novamente.";
const REMOVED = "Nome removido: Pelle.";

type Page = ReturnType<typeof openNamesPage>;

const focused = (element: () => Element) =>
  waitFor(() => expect(document.activeElement).toBe(element()));

/** The failure, and whether it is in the item of this name. */
function expectFailureBelow(name: string) {
  expect(alerts().map((each) => each.textContent)).toEqual([FAILED]);
  expect(alerts()[0].closest("li")).toBe(remover(name).closest("li"));
}

function expectFailureBelowSearch() {
  expect(alerts().map((each) => each.textContent)).toEqual([FAILED]);
  expect(alerts()[0].closest("li")).toBeNull();
  expect(
    searchStatus().compareDocumentPosition(alerts()[0]) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
}

/** Types a name and presses "Cadastrar". */
function registerName() {
  const field = screen.getByRole("textbox", { name: "Nomes para cadastrar" });
  fireEvent.change(field, { target: { value: "Gal" } });
  press(button("Cadastrar"));
}

describe("name-removal criterion 5: each answer", () => {
  it.each<[string, (page: Page) => Promise<void>]>([
    ["`failed`", (page) => page.failed()],
    ["a call that never arrives", (page) => page.lost()],
  ])(
    "closes on %s, with the alert below that name and the focus on its `Remover`",
    async (_, answer) => {
      const page = openNamesPage();
      askAndConfirm("Pelle");
      await answer(page);
      await focused(() => remover("Pelle"));
      expect(dialog()).toBeNull();
      expectFailureBelow("Pelle");
      expect(searchStatus().textContent).toBe("2 nomes encontrados.");
    },
  );

  it("goes to `/` on signed_out, with no message", async () => {
    router.replace.mockClear();
    const page = openNamesPage();
    askAndConfirm("Pelle");
    await page.signedOut();
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/");
    expect(alerts()).toEqual([]);
    expect(searchStatus().textContent).toBe("2 nomes encontrados.");
  });
});

describe("name-removal criterion 5: a message goes", () => {
  async function told(outcome: "removed" | "failed") {
    const page = openNamesPage();
    askAndConfirm("Pelle");
    await (outcome === "failed" ? page.failed() : page.removed("Pelle"));
    return page;
  }

  const expectNoMessage = () => {
    expect(alerts()).toEqual([]);
    expect(searchStatus().textContent).not.toContain("removido");
  };

  it.each(["removed", "failed"] as const)(
    "drops the %s message when the search text changes",
    async (outcome) => {
      await told(outcome);
      search("pele");
      expectNoMessage();
    },
  );

  it.each(["removed", "failed"] as const)(
    "drops the %s message when `Remover` is pressed, even if the friend goes back",
    async (outcome) => {
      await told(outcome);
      press(remover("Pelé"));
      press(button("Voltar"));
      expectNoMessage();
    },
  );

  it.each(["removed", "failed"] as const)(
    "drops the %s message when `Cadastrar` is pressed",
    async (outcome) => {
      await told(outcome);
      // Nothing typed, so nothing is sent.
      press(button("Cadastrar"));
      expect(searchStatus().textContent).not.toContain("removido");
      expect(alerts().map((each) => each.textContent)).toEqual([
        "Escreva pelo menos um nome.",
      ]);
    },
  );
});

describe("name-removal criterion 5: 10 seconds and a late answer", () => {
  afterEach(() => vi.useRealTimers());

  const wait = (ms: number) => act(async () => vi.advanceTimersByTime(ms));

  async function stalled() {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const page = openNamesPage();
    askAndConfirm("Pelle");
    await wait(10_000);
    return page;
  }

  /** The dialog closed on a removal still on its way. */
  async function leftBehind() {
    const page = await stalled();
    press(button("Voltar"));
    await wait(0);
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(remover("Pelle"));
    return page;
  }

  it("holds the dialog for 10 seconds, and then lets the friend close it", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const page = openNamesPage();
    askAndConfirm("Pelle");
    await wait(9_999);
    press(button("Voltar"));
    escape();
    expect(dialog()).not.toBeNull();
    await wait(1);
    escape();
    await wait(0);
    expect(dialog()).toBeNull();
    await page.removed("Pelle");
  });

  it("closes by itself on an answer that comes after 10 seconds", async () => {
    const page = await stalled();
    await page.removed("Pelle");
    await wait(0);
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(searchField());
  });

  it("shows a late removal, and moves the focus to the search when it was lost", async () => {
    const page = await leftBehind();
    // The focused "Remover" goes with its name.
    await page.removed("Pelle");
    await wait(0);
    expect(searchStatus().textContent).toBe(`1 nome encontrado.${REMOVED}`);
    expect(document.activeElement).toBe(searchField());
  });

  it("shows a late removal without taking the focus from where the friend is", async () => {
    const page = await leftBehind();
    act(() => remover("Pelé").focus());
    await page.removed("Pelle");
    await wait(0);
    expect(searchStatus().textContent).toBe(`1 nome encontrado.${REMOVED}`);
    expect(document.activeElement).toBe(remover("Pelé"));
  });

  it("moves the focus to the search when the focused name had been removed by another friend", async () => {
    const page = await leftBehind();
    act(() => remover("Pelé").focus());
    await page.removed("Pelle", ["Zico"]);
    await wait(0);
    expect(listedNames()).toEqual([]);
    expect(document.activeElement).toBe(searchField());
  });

  it("shows a late `failed` below its name, leaving the focus where it is", async () => {
    const page = await leftBehind();
    act(() => searchField().focus());
    await page.failed();
    await wait(0);
    expectFailureBelow("Pelle");
    expect(document.activeElement).toBe(searchField());
  });

  it("shows a late `failed` below the search when its name is no longer shown", async () => {
    const page = await leftBehind();
    act(() => searchField().focus());
    search("zico");
    await page.failed();
    await wait(0);
    expectFailureBelowSearch();
    expect(document.activeElement).toBe(searchField());
  });

  it("puts the lost focus on the search when the late `failed` has no name to go to", async () => {
    const page = await leftBehind();
    // As a click on an empty part of the page does.
    await act(async () => remover("Pelle").blur());
    search("zico");
    expect(document.activeElement).toBe(document.body);
    await page.failed();
    await wait(0);
    expectFailureBelowSearch();
    expect(document.activeElement).toBe(searchField());
  });
});

describe("name-removal criterion 5: one request at a time", () => {
  const unavailable = (name: string) =>
    button(name).getAttribute("aria-disabled");

  afterEach(() => vi.useRealTimers());

  it("makes `Remover` do nothing, and look so, while a registration is on its way", async () => {
    const page = openNamesPage();
    registerName();
    search("pel");
    expect(unavailable("Remover Pelle")).toBe("true");
    press(remover("Pelle"));
    expect(dialog()).toBeNull();
    await page.registered(["Gal", "Pelé", "Pelle", "Zico"]);
    expect(unavailable("Remover Pelle")).toBe("false");
    expect(page.remove).not.toHaveBeenCalled();
  });

  it("makes `Cadastrar` and every `Remover` do nothing while a removal is on its way", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const page = openNamesPage();
    askAndConfirm("Pelle");
    await act(async () => vi.advanceTimersByTime(10_000));
    press(button("Voltar"));
    expect(unavailable("Cadastrar")).toBe("true");
    expect(unavailable("Remover Pelle")).toBe("true");
    expect(unavailable("Remover Pelé")).toBe("true");
    registerName();
    press(remover("Pelé"));
    expect(dialog()).toBeNull();
    expect(page.add).not.toHaveBeenCalled();
    expect(page.remove).toHaveBeenCalledOnce();
    await page.removed("Pelle");
    expect(unavailable("Cadastrar")).toBe("false");
    expect(unavailable("Remover Pelé")).toBe("false");
  });

  // The line of 2026-12-26 under the answers: another friend removed the
  // focused name.
  it("focuses the search when the registration's page drops the focused `Remover`", async () => {
    const page = openNamesPage();
    registerName();
    search("pel");
    act(() => remover("Pelle").focus());
    await page.registered(["Gal", "Pelé", "Zico"]);
    expect(listedNames()).toEqual(["Pelé"]);
    await focused(searchField);
  });

  it("focuses the heading when that page has no name left", async () => {
    const page = openNamesPage();
    registerName();
    search("pel");
    act(() => remover("Pelle").focus());
    await page.registered([]);
    expect(screen.queryByRole("searchbox")).toBeNull();
    await focused(() => screen.getByRole("heading", { level: 1 }));
  });

  it("does not take the focus back once the friend has left the `Remover`", async () => {
    const page = openNamesPage();
    registerName();
    search("pel");
    act(() => remover("Pelle").focus());
    act(() => remover("Pelle").blur());
    await page.registered(["Gal", "Pelé", "Zico"]);
    expect(listedNames()).toEqual(["Pelé"]);
    expect(document.activeElement).toBe(document.body);
  });
});
