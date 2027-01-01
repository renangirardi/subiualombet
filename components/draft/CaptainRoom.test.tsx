// Criteria 1, 4 and 6 of docs/features/captain-choice.md: what each view of the
// captains' page says, and the automated accessibility checks on each.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CaptainRoom } from "@/components/draft/CaptainRoom";
import {
  action,
  alert,
  buttons,
  chooseButton,
  confirmName,
  dialog,
  drawRoom,
  heading,
  holdAction,
  overOf,
  press,
  setUpHeldAction,
  STARTED,
  TEXTS,
} from "@/testing/captainRoom.harness";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";

setUpFakeDialog();
setUpHeldAction();

const HIDDEN =
  "Os capitães dos outros aparecem depois que você escolher o seu.";
const RELOAD = "Para ver novas escolhas, recarregue a página.";

const links = () =>
  screen
    .queryAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);
const BACK = ["Voltar ao início", "/"];
const BOARD = ["Abrir o draft de 2027", "/seasons/2027/draft"];

/** The four lists, each with its friend's five names. */
const friends = () =>
  screen
    .getAllByRole("heading", { level: 3 })
    .map((title) => title.closest("li")!);
/** What is said of the captain there: the state, or the marked name. */
const said = (list: HTMLElement) =>
  within(list).queryByText(/^Capitão: /)?.textContent ??
  within(list)
    .getAllByRole("listitem")
    .filter((name) => within(name).queryByText("Capitão"))
    .map((name) => name.firstElementChild!.textContent)
    .join();

describe("captain-choice criterion 1: the views with no captain to show", () => {
  it.each([
    [
      { kind: "no_year" },
      "Listas e capitães",
      "Este endereço não é de nenhum draft.",
      [BACK],
    ],
    [
      { kind: "no_draft", year: 2028 },
      "Listas e capitães de 2028",
      "Não há ordem sorteada para 2028.",
      [BACK],
    ],
    [
      { kind: "not_over", year: 2027, startedAt: STARTED },
      "Listas e capitães de 2027",
      "O draft ainda não terminou. Os capitães são escolhidos depois do último nome.",
      [BOARD, BACK],
    ],
  ] as const)("shows %j", async (view, title, reason, ways) => {
    const { container } = drawRoom(view);
    expect(heading().textContent).toBe(title);
    expect(screen.getByText(reason)).toBeDefined();
    expect(links()).toEqual(ways);
    expect(buttons()).toEqual([]);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    await expectNoA11yViolations(container);
  });
});

describe("captain-choice: the views of a draft that is over", () => {
  it("shows a player with no captain their names, then the four, hidden", async () => {
    const { container } = drawRoom(overOf({ captains: [null, 2] }));
    expect(heading().textContent).toBe("Listas e capitães de 2027");
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["Seu capitão", "As quatro listas"]);
    expect(screen.getByText(HIDDEN)).toBeDefined();
    expect(screen.getByText(RELOAD)).toBeDefined();
    expect(friends().map(said)).toEqual([
      "Capitão: Ainda não escolheu",
      "Capitão: Já escolheu",
      "Capitão: Ainda não escolheu",
      "Capitão: Ainda não escolheu",
    ]);
    expect(within(friends()[1]).getByText("Famoso 2")).toBeDefined();
    expect(screen.queryByText("Capitão")).toBeNull();
    expect(links()).toEqual([BOARD, BACK]);
    await expectNoA11yViolations(container);
  });

  it("names the captains to a player who has one, with no button", async () => {
    const { container } = drawRoom(overOf({ captains: [1, 2] }));
    expect(screen.queryByText(HIDDEN)).toBeNull();
    expect(buttons()).toEqual([]);
    expect(said(friends()[1])).toBe("Famoso 2");
    expect(said(friends()[2])).toBe("Capitão: Ainda não escolheu");
    expect(screen.getByText(RELOAD)).toBeDefined();
    await expectNoA11yViolations(container);
  });

  it("shows someone who is not a player only the four", async () => {
    const { container } = drawRoom(overOf({ own: null, captains: [1] }));
    expect(screen.queryByRole("heading", { name: "Seu capitão" })).toBeNull();
    expect(screen.queryByText(HIDDEN)).toBeNull();
    expect(buttons()).toEqual([]);
    expect(said(friends()[0])).toBe("Famoso 1");
    await expectNoA11yViolations(container);
  });

  it("puts no empty element under the heading with nothing to tell", () => {
    drawRoom();
    expect(alert()).toBeNull();
    expect(heading().nextElementSibling!.textContent).not.toBe("");
  });

  it("does not ask to reload once no other friend is missing", () => {
    drawRoom(overOf({ captains: [1, 2, 3, 4] }));
    expect(screen.queryByText(RELOAD)).toBeNull();
  });

  it("shows markup in names as text, and calls a friend with no name so", () => {
    const picks = ["<b>x</b>", ...Array(19).fill("Outro")];
    drawRoom(overOf({ picks, names: ["", "", "Duda", "Bia"] }));
    expect(chooseButton("<b>x</b>")).toBeDefined();
    expect(document.querySelector("b")).toBeNull();
    expect(screen.getAllByText("Amigo sem nome")).toHaveLength(2);
  });
});

describe("captain-choice criterion 6: the confirmation and the messages", () => {
  it("has no violation with the confirmation open", async () => {
    const { container } = drawRoom();
    await press(chooseButton("Famoso 1"));
    expect(dialog()).not.toBeNull();
    await expectNoA11yViolations(container);
  });

  it.each([
    ["failed", TEXTS.failed, overOf()],
    ["already_chosen", TEXTS.alreadyChosen, overOf({ captains: [8] })],
    ["undone", TEXTS.undone, overOf({ startedAt: "2027-02-01T00:00:00.000Z" })],
  ] as const)("has no violation with %s", async (problem, text, after) => {
    const { container, page } = drawRoom();
    const answer = holdAction();
    await confirmName("Famoso 1");
    await answer(problem, () => page(after));
    expect(alert()).toBe(text);
    await expectNoA11yViolations(container);
  });
});

describe("extra-round criteria 5 and 6: the lists with extra names", () => {
  const picks = Array.from({ length: 25 }, (_, i) => `Famoso ${i + 1}`);
  const view = {
    ...overOf({ picks, captains: [null, 2, 3, 4] }),
    extraRounds: 2,
    pickedOn: [21, 22, 23, 24, 25].map((number) => ({
      number,
      date: "2027-02-05",
    })),
  };
  const deaths = {
    record: async () => ({ problem: null }),
    remove: async () => ({ problem: null }),
    open: true,
  };

  it("offers Registrar morte the extra names, and has no violations", async () => {
    const { container } = render(
      <CaptainRoom view={view} action={action} deaths={deaths} />,
    );
    await expectNoA11yViolations(container);
    await press(screen.getByRole("button", { name: "Registrar morte" }));
    const offered = Array.from(
      dialog()!.querySelectorAll("option"),
      (option) => option.textContent,
    );
    expect(offered).toEqual(expect.arrayContaining(["Famoso 21", "Famoso 25"]));
    await expectNoA11yViolations(container);
  });
});
