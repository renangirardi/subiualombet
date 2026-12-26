// Criteria 5 and 6 of docs/features/name-register.md for the whole page: what is
// on it, in which order, and its automated accessibility checks.
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NightView } from "@/components/auth/NightView";
import type { AddNamesResult } from "@/lib/names/nameSaving";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { NameRegister } from "./NameRegister";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

const INTRO = "Uma lista dos quatro. É dela que saem os nomes do draft.";
const HINT =
  "Escreva um nome por linha, sem números nem marcadores. Confira antes: para corrigir, só removendo e cadastrando.";
const RELOAD =
  "Para ver o que os outros cadastraram ou removeram, recarregue a página.";
const NONE = "Ainda não há nomes cadastrados.";

const page = (names: string[], result: AddNamesResult) => (
  <NightView>
    <NameRegister
      names={names}
      action={async () => result}
      removeAction={async () => ({ problem: null })}
    />
  </NightView>
);

const field = () => screen.getByRole<HTMLTextAreaElement>("textbox");
// The form's own status: the page has a second one, below the search.
const status = () => within(field().closest("form")!).getByRole("status");

async function send(typed: string) {
  fireEvent.change(field(), { target: { value: typed } });
  fireEvent.click(screen.getByRole("button", { name: "Cadastrar" }));
  await waitFor(() => {
    expect(field().readOnly).toBe(false);
    expect(screen.queryByRole("alert") ?? status().firstChild).not.toBeNull();
  });
}

/** The texts of the elements the field is described by, in order. */
const described = () =>
  field()
    .getAttribute("aria-describedby")!
    .split(" ")
    .map((id) => document.getElementById(id)!.textContent);

const SAVED: AddNamesResult = {
  problem: null,
  added: 1,
  repeated: [],
  invalid: [],
};

describe("name-register: the page", () => {
  it("shows the empty sentence and no list, count or reload note with no name", async () => {
    const { container } = render(page([], SAVED));
    expect(screen.getByText(INTRO)).toBeDefined();
    expect(screen.getByText(NONE)).toBeDefined();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(screen.queryByText(RELOAD)).toBeNull();
    await expectNoA11yViolations(container);
  });

  it("has its parts in the order of the Brief, with the names as given", async () => {
    const { container } = render(page(["Ana Teste", "<b>x</b>"], SAVED));
    const parts = [
      screen.getByRole("heading", { level: 1, name: "Nomes de famosos" }),
      screen.getByText(INTRO),
      field(),
      status(),
      screen.getByRole("button", { name: "Cadastrar" }),
      screen.getByRole("link"),
      screen.getByRole("heading", { level: 2, name: "2 nomes cadastrados" }),
      screen.getByText(RELOAD),
      screen.getByRole("list"),
    ];
    for (const [index, part] of parts.slice(1).entries()) {
      expect(
        parts[index].compareDocumentPosition(part) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    expect(screen.getByRole("link").getAttribute("href")).toBe("/");
    expect(
      screen.getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual(["Ana Teste", "<b>x</b>"]);
    expect(container.querySelector("b")).toBeNull();
    await expectNoA11yViolations(container);
  });

  it("ties the hint alone to the field before anything is sent", () => {
    render(page([], SAVED));
    expect(described()).toEqual([HINT]);
    expect(field().getAttribute("aria-invalid")).toBeNull();
  });

  it.each<[string, string, AddNamesResult, boolean]>([
    ["nothing typed", " ", SAVED, true],
    ["a text over the limit", "a".repeat(100_001), SAVED, true],
    ["invalid lines", "...", { ...SAVED, added: 0, invalid: ["..."] }, true],
    ["a result", "Ana Teste", SAVED, false],
    ["a failure", "Ana Teste", { problem: "failed" }, false],
  ])(
    "passes the accessibility checks with the message of %s",
    async (_, typed, result, tied) => {
      const { container } = render(page(["Bia Teste"], result));
      await send(typed);
      const message =
        screen.queryByRole("alert")?.textContent || status().textContent;
      expect(message).toBeTruthy();
      expect(described()).toEqual(tied ? [HINT, message] : [HINT]);
      expect(field().getAttribute("aria-invalid")).toBe(tied ? "true" : null);
      await expectNoA11yViolations(container);
    },
  );

  it("keeps the result when the page arrives with the first names", async () => {
    const { rerender } = render(page([], SAVED));
    await send("Ana Teste");
    rerender(page(["Ana Teste"], SAVED));
    expect(status().textContent).toBe("1 nome cadastrado.");
    expect(screen.getByRole("listitem").textContent).toBe("Ana Teste");
    expect(screen.getByText(INTRO)).toBeDefined();
  });
});
