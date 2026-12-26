// Criterion 1 of docs/features/pick-from-list.md: who has the button, the dialog,
// the search and its counts, and choosing or leaving.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PickResult } from "@/lib/draft/draftState";
import {
  showModal,
  useFakeDialog as setUpFakeDialog,
} from "@/testing/fakeDialog";
import {
  openList,
  register,
  search,
  searchField,
  useFakeNames as setUpFakeNames,
} from "@/testing/pickList.harness";
import { DraftBoard } from "./DraftBoard";
import { PickProvider } from "./PickProvider";

const STARTED = "2027-01-05T12:00:00.000Z";
const action = vi.fn<(data: FormData) => Promise<PickResult>>();

const button = (name: string) => screen.getByRole("button", { name });
const opener = () => screen.queryByRole("button", { name: "Escolher um nome" });
const list = () =>
  screen.getByRole("dialog", { name: "Escolha um nome" }) as HTMLElement;
const status = () => within(list()).getByRole("status").textContent;
const shown = () =>
  within(list())
    .queryAllByRole("listitem")
    .map((each) => each.textContent);

const friends = ["Caio", "Ana", "Duda", "Bia"].map((name, index) => ({
  position: index + 1,
  name,
  imageUrl: null,
  listPosition: index,
}));

type Board = { onTurn?: boolean; picks?: string[] };

function draw({ onTurn = true, picks = [] }: Board = {}) {
  action.mockReset().mockResolvedValue({ problem: null });
  return render(
    <PickProvider action={action} addNames={vi.fn()}>
      <DraftBoard
        year={2027}
        startedAt={STARTED}
        players={friends}
        picks={picks}
        onTurn={onTurn}
      />
    </PickProvider>,
  );
}

async function opened(names: string[], board?: Board) {
  register(...names);
  const view = draw(board);
  await openList();
  return view;
}

const escape = () =>
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );

/** In the order of `/names`, which is not the order of the letters typed. */
const NAMES = ["Elis Regina", "Pelé", "Zé da Silva"];

setUpFakeDialog();
setUpFakeNames();

describe("pick-from-list criterion 1: the button and the dialog", () => {
  it("gives the friend on turn the button and no text field", () => {
    draw();
    expect(opener()).not.toBeNull();
    expect(opener()!.getAttribute("type")).toBe("button");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("gives the others neither button nor field, and asks for no names", () => {
    draw({ onTurn: false });
    expect(opener()).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("asks for no names until the button is pressed", () => {
    draw();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("opens a modal with the title, way out, search, status and names in this order, focus in the search", async () => {
    await opened(NAMES);
    expect(showModal).toHaveBeenCalledOnce();
    const parts = [
      within(list()).getByText("Escolha um nome"),
      button("Voltar"),
      searchField(),
      within(list()).getByRole("status"),
      within(list()).getByRole("list"),
    ];
    for (const [index, part] of parts.slice(1).entries()) {
      const after = parts[index].compareDocumentPosition(part);
      expect(after & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(searchField().type).toBe("text");
    expect(document.activeElement).toBe(searchField());
  });

  it("selects the text kept in the search on reopening, so that typing replaces it", async () => {
    await opened(NAMES);
    search("ze");
    fireEvent.click(button("Voltar"));
    await openList();
    const field = searchField();
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 2]);
  });
});

describe("pick-from-list criterion 1: the names and the search", () => {
  it("shows every registered name in the order the route gives, as buttons", async () => {
    await opened(["Zico", "Elis", "Pelé"]);
    expect(shown()).toEqual(["Zico", "Elis", "Pelé"]);
    expect(within(list()).getAllByRole("listitem")[0].firstChild).toBe(
      button("Zico"),
    );
  });

  it.each<[string, string[], string]>([
    ["", NAMES, "3 nomes"],
    ["SILVA", ["Zé da Silva"], "1 nome encontrado."],
    [" ze  da", ["Zé da Silva"], "1 nome encontrado."],
    ["ze silva", ["Zé da Silva"], "1 nome encontrado."],
    ["silva ze", ["Zé da Silva"], "1 nome encontrado."],
    ["el", ["Elis Regina", "Pelé"], "2 nomes encontrados."],
    ["ze regina", [], "Nenhum nome encontrado."],
    ["   ", NAMES, "3 nomes"],
  ])("searching %j shows %j and says %j", async (text, names, said) => {
    await opened(NAMES);
    search(text);
    expect(shown()).toEqual(names);
    expect(status()).toBe(said);
  });

  it("counts one registered name", async () => {
    await opened(["Pelé"]);
    expect(status()).toBe("1 nome");
  });

  it("counts a picked name among those shown", async () => {
    await opened(NAMES, { picks: ["Pelé"] });
    expect(status()).toBe("3 nomes");
    search("pele");
    expect(status()).toBe("1 nome encontrado.");
  });

  it("writes a count from 1.000 with its dot", async () => {
    await opened(Array.from({ length: 1000 }, (_, i) => `Nome ${i}`));
    expect(status()).toBe("1.000 nomes");
    search("nome");
    expect(status()).toBe("1.000 nomes encontrados.");
  });

  it("shows markup in a name and in the search as text", async () => {
    const { container } = await opened(["<b>x</b>"]);
    expect(shown()).toEqual(["<b>x</b>"]);
    search("<i>y</i>");
    expect(button("Cadastrar e escolher “<i>y</i>”").textContent).toBe(
      "Cadastrar e escolher “<i>y</i>”",
    );
    expect(container.querySelector("b, i")).toBeNull();
  });
});

describe("pick-from-list criterion 1: choosing and leaving", () => {
  it("closes the list for the confirmation and sends nothing until it is confirmed", async () => {
    await opened(NAMES);
    await act(async () => fireEvent.click(button("Pelé")));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(
      screen.getByRole("dialog", { name: "Confirmar esta escolha?" })
        .textContent,
    ).toContain("Pelé");
    expect(action).not.toHaveBeenCalled();
    // The safe action has the focus, so that a second Enter confirms nothing.
    expect(document.activeElement).toBe(button("Voltar"));
    await act(async () => fireEvent.click(button("Confirmar escolha")));
    expect(action).toHaveBeenCalledOnce();
    expect(Object.fromEntries(action.mock.calls[0][0].entries())).toEqual({
      year: "2027",
      startedAt: STARTED,
      number: "1",
      name: "Pelé",
    });
  });

  it.each([
    ["Voltar", () => fireEvent.click(button("Voltar"))],
    ["Escape", escape],
  ])(
    "leaves the list by %s, saving nothing, with focus on the button and the text kept",
    async (_, leave) => {
      await opened(NAMES);
      search("ze");
      await act(async () => {
        leave();
      });
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(opener());
      expect(action).not.toHaveBeenCalled();
      await openList();
      expect(searchField().value).toBe("ze");
    },
  );

  it("closes too when the browser closes the dialog by itself", async () => {
    await opened(NAMES);
    const dialog = list() as HTMLDialogElement;
    await act(async () => {
      dialog.removeAttribute("open");
      fireEvent(dialog, new Event("close"));
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener());
  });

  it("marks a name picked in other letters Já escolhido, in its place, and opens nothing for it", async () => {
    await opened(NAMES, { picks: ["PELE"] });
    expect(shown()).toEqual([
      "Elis Regina",
      "Pelé Já escolhido",
      "Zé da Silva",
    ]);
    await act(async () => fireEvent.click(button("Pelé Já escolhido")));
    expect(screen.getAllByRole("dialog")).toEqual([list()]);
    expect(screen.queryByText("Confirmar esta escolha?")).toBeNull();
    expect(action).not.toHaveBeenCalled();
  });
});
