// Criteria 3 and 5 of docs/features/name-register.md on the page: each row of
// "On the screen", with its message, field and focus.
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AddNamesResult } from "@/lib/names/nameSaving";
import { AddNames } from "./AddNames";
import type { AddNamesAction } from "./useAddNames";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const EMPTY = "Escreva pelo menos um nome.";
const TOO_BIG = "O texto é grande demais. Cadastre até 1.000 nomes por vez.";
const FAILED = "Não foi possível cadastrar os nomes. Tente novamente.";
const RULE =
  "Um nome precisa ter uma letra ou número e no máximo 80 caracteres.";
const SAVED = { problem: null, repeated: [], invalid: [] as string[] };

const lines = (count: number) =>
  Array.from({ length: count }, (_, index) => `Nome ${index}`).join("\n");

/**
 * The field and button, over an action that answers when told to. Each sending
 * must be answered: React holds back every later transition behind one that
 * never ends, in the tests after it too.
 */
function open() {
  let answer: (result: AddNamesResult) => void = () => {};
  const action = vi.fn<AddNamesAction>(
    () => new Promise((resolve) => (answer = resolve)),
  );
  render(<AddNames action={action} />);
  const field = screen.getByRole<HTMLTextAreaElement>("textbox", {
    name: "Nomes para cadastrar",
  });
  const button = screen.getByRole("button", { name: "Cadastrar" });
  const type = (value: string) =>
    fireEvent.change(field, { target: { value } });
  // As a person does it: the button takes the focus, then is pressed.
  const press = () => {
    button.focus();
    fireEvent.click(button);
  };
  /** Once the answer is on the page, the field takes text again. */
  const answered = async () => {
    await waitFor(() => expect(field.readOnly).toBe(false));
    // The focus moves in an effect, which `waitFor` does not wait for.
    await act(async () => {});
  };
  const reply = async (result: AddNamesResult) => {
    await act(async () => answer(result));
    await answered();
  };
  const later = (result: AddNamesResult) => answer(result);
  return { action, field, button, type, press, answered, reply, answer: later };
}

const said = () => ({
  status: screen.getByRole("status").textContent,
  alert: screen.queryByRole("alert")?.textContent ?? null,
});

describe("name-register: on the screen", () => {
  it.each([
    ["nothing but blank lines", " \n\u200b\n\t", EMPTY],
    ["1,001 lines", lines(1001), TOO_BIG],
    ["100,001 characters", "a".repeat(100_001), TOO_BIG],
    ["100,001 characters with CRLF", `a${"\r\n".repeat(1e5)}`, TOO_BIG],
  ])(
    "refuses %s without sending: alert, text kept, focus on the field",
    (_, typed, message) => {
      const page = open();
      page.type(typed);
      const kept = page.field.value;
      page.press();
      expect(page.action).not.toHaveBeenCalled();
      expect(said()).toEqual({ status: "", alert: message });
      expect(page.field.value).toBe(kept);
      expect(document.activeElement).toBe(page.field);
    },
  );

  it.each([
    ["1,000 lines and blank ones", `\n${lines(1000)}\n\n`],
    ["100,000 characters", `a${"\n".repeat(99_998)}b`],
    ["100,000 characters with CRLF", `a${"\r\n".repeat(99_998)}b`],
  ])("sends %s", async (_, typed) => {
    const page = open();
    page.type(typed);
    page.press();
    expect(page.action).toHaveBeenCalledTimes(1);
    const sent = page.action.mock.calls[0][0].getAll("names");
    expect(sent).toEqual([page.field.value]);
    await page.reply({ ...SAVED, added: 1 });
  });

  it("moves the focus back to the field at a second refusal", () => {
    const page = open();
    page.press();
    page.press();
    expect(document.activeElement).toBe(page.field);
  });

  it("tells the worked example's result, leaving only the invalid line, with focus on the field", async () => {
    const page = open();
    page.type("Pelé\n  zico \n\nPELE\n...\nGal  Costa");
    page.press();
    await page.reply({
      problem: null,
      added: 2,
      repeated: ["zico", "PELE"],
      invalid: ["..."],
    });
    expect(said()).toEqual({
      status: `2 nomes cadastrados. 2 já estavam na lista: zico, PELE. 1 linha não foi cadastrada e continua no campo. ${RULE}`,
      alert: null,
    });
    expect(page.field.value).toBe("...");
    expect(document.activeElement).toBe(page.field);
  });

  it("keeps several invalid lines as sent", async () => {
    const page = open();
    page.type("Ana Teste\n  ... \n!!");
    page.press();
    await page.reply({ ...SAVED, added: 1, invalid: ["  ... ", "!!"] });
    expect(said().status).toBe(
      `1 nome cadastrado. 2 linhas não foram cadastradas e continuam no campo. ${RULE}`,
    );
    expect(page.field.value).toBe("  ... \n!!");
  });

  it("empties the field and stays on the button when every line was taken", async () => {
    const page = open();
    page.type("Ana Teste");
    page.press();
    await page.reply({ ...SAVED, added: 1 });
    expect(said()).toEqual({ status: "1 nome cadastrado.", alert: null });
    expect(page.field.value).toBe("");
    expect(document.activeElement).toBe(page.button);
  });

  it("shows 20 of 25 repeated names and how many more", async () => {
    const names = Array.from({ length: 25 }, (_, index) => `n${index + 1}`);
    const page = open();
    page.type(names.join("\n"));
    page.press();
    await page.reply({ ...SAVED, added: 0, repeated: names });
    expect(said().status).toBe(
      `Nenhum nome novo. 25 já estavam na lista: ${names.slice(0, 20).join(", ")} e mais 5.`,
    );
  });

  it("shows markup in a repeated name as text", async () => {
    const page = open();
    page.type("<b>x</b>");
    page.press();
    await page.reply({ ...SAVED, added: 0, repeated: ["<b>x</b>"] });
    expect(said().status).toContain("<b>x</b>.");
    expect(screen.getByRole("status").querySelector("b")).toBeNull();
  });

  it("says failed, keeping the text and the focus on the button", async () => {
    const page = open();
    page.type("Ana Teste\n...");
    page.press();
    await page.reply({ problem: "failed" });
    expect(said()).toEqual({ status: "", alert: FAILED });
    expect(page.field.value).toBe("Ana Teste\n...");
    expect(document.activeElement).toBe(page.button);
  });

  it("says failed when the call never arrives, with focus on the button", async () => {
    const page = open();
    page.action.mockRejectedValueOnce(new Error("offline"));
    page.type("Ana Teste");
    page.press();
    await page.answered();
    expect(said()).toEqual({ status: "", alert: FAILED });
    expect(page.field.value).toBe("Ana Teste");
    expect(document.activeElement).toBe(page.button);
  });

  it("is read-only and sends nothing more while a request is on its way", async () => {
    const page = open();
    page.type("Ana Teste");
    page.press();
    expect(page.field.readOnly).toBe(true);
    expect(page.button.getAttribute("aria-disabled")).toBe("true");
    expect(page.button.hasAttribute("disabled")).toBe(false);
    page.press();
    fireEvent.submit(page.button.closest("form")!);
    expect(page.action).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(page.button);
    await page.reply({ ...SAVED, added: 1 });
    expect(page.field.readOnly).toBe(false);
    expect(page.button.getAttribute("aria-disabled")).toBe("false");
  });

  it.each<[string, AddNamesResult]>([
    ["a result", { ...SAVED, added: 1 }],
    ["a failure", { problem: "failed" }],
  ])("drops %s when the button is pressed again", async (_, result) => {
    const page = open();
    page.type("Ana Teste");
    page.press();
    await page.reply(result);
    page.type("Bia Teste");
    page.press();
    expect(said()).toEqual({ status: "", alert: null });
    await page.reply({ ...SAVED, added: 1 });
  });

  it("goes to `/` on signed_out, with no message", async () => {
    router.replace.mockClear();
    const page = open();
    page.type("Ana Teste");
    page.press();
    await act(async () => page.answer({ problem: "signed_out" }));
    expect(router.replace).toHaveBeenCalledWith("/");
    expect(said()).toEqual({ status: "", alert: null });
  });

  it("has a text area, so Enter starts a line, and only its button sends", () => {
    const page = open();
    expect(page.field.tagName).toBe("TEXTAREA");
    expect(screen.getAllByRole("button")).toEqual([page.button]);
    // Without scripts a submit of a `dialog` form does nothing.
    expect(page.button.closest("form")!.getAttribute("method")).toBe("dialog");
  });
});
