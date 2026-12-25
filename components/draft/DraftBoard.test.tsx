// The board and "no draft" (docs/features/draft-board.md): criteria 2, 3 and 6
// and the edge cases about names and pictures. Layout is checked by hand.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import avatar from "@/components/art/FriendAvatar.module.css";
import type { OrderPlayer } from "@/lib/draft/draftState";
import { cssRules } from "@/testing/cssRules";
import styles from "./draft.module.css";
import { DraftBoard } from "./DraftBoard";
import { NoDraft } from "./NoDraft";

const player = (
  position: number,
  name: string,
  listPosition: number | null = position - 1,
  imageUrl: string | null = null,
): OrderPlayer => ({ position, name, imageUrl, listPosition });

// Out of order on purpose: a turn goes by `position`, not by place here.
const PLAYERS = [
  player(3, "Duda"),
  player(1, "Caio"),
  player(4, "Bia"),
  player(2, "Ana"),
];

const NO_PICKS = {
  startedAt: "2027-01-05T12:00:00.000Z",
  picks: [],
  onTurn: false,
};
const draw = (players = PLAYERS) =>
  render(<DraftBoard year={2027} players={players} {...NO_PICKS} />);

const round = (number: number) =>
  screen.getByRole("list", { name: `Rodada ${number}` });

const namesOf = (number: number) =>
  within(round(number))
    .getAllByRole("listitem")
    .map((item) => item.querySelector("span:last-child")!.textContent);

const starter = () =>
  screen.getByText("Quem começa:").nextElementSibling as HTMLElement;

describe("draft-board criterion 2: the board", () => {
  it("is headed by the year, with one level 2 heading per round", () => {
    draw();
    expect(
      screen
        .getAllByRole("heading")
        .map((each) => `${each.tagName} ${each.textContent}`),
    ).toEqual([
      "H1 Draft de 2027",
      "H2 Rodada 1",
      "H2 Rodada 2",
      "H2 Rodada 3",
      "H2 Rodada 4",
      "H2 Rodada 5",
    ]);
  });

  it("says who starts, with picture and name, and explains the reversal", () => {
    draw();
    expect(starter().textContent).toBe("CCaio");
    expect(starter().querySelector("[aria-hidden]")!.textContent).toBe("C");
    expect(
      screen.getByText(
        "Cada um escolhe um nome por vez, e a ordem se inverte a cada rodada.",
      ),
    ).toBeDefined();
  });

  it("lists each round's friends in the snake's order", () => {
    draw();
    const forward = ["Caio", "Ana", "Duda", "Bia"];
    const backward = ["Bia", "Duda", "Ana", "Caio"];
    expect([1, 2, 3, 4, 5].map(namesOf)).toEqual([
      forward,
      backward,
      forward,
      backward,
      forward,
    ]);
  });

  it("numbers the five lists from 1, 5, 9, 13 and 17, as markup and as drawn", () => {
    draw();
    const lists = screen.getAllByRole("list");
    expect(lists.map((list) => list.tagName)).toEqual(Array(5).fill("OL"));
    expect(lists.map((list) => list.getAttribute("start"))).toEqual([
      "1",
      "5",
      "9",
      "13",
      "17",
    ]);
    // The stylesheet draws the numbers: it counts from one before the first.
    expect(lists.map((list) => list.style.counterReset)).toEqual([
      "place 0",
      "place 4",
      "place 8",
      "place 12",
      "place 16",
    ]);
    const rules = cssRules("components/draft/draft.module.css");
    expect(rules.get(".order li::before")).toMatchObject({
      content: 'counter(place) "."',
      "counter-increment": "place",
    });
  });

  it('says "Ordem inversa" beside rounds 2 and 4 only', () => {
    draw();
    const beside = [1, 2, 3, 4, 5].map(
      (number) =>
        screen.getByRole("heading", { name: `Rodada ${number}` })
          .nextElementSibling?.textContent ?? null,
    );
    expect(beside).toEqual([
      null,
      "Ordem inversa",
      null,
      "Ordem inversa",
      null,
    ]);
    expect(screen.getAllByText("Ordem inversa")).toHaveLength(2);
  });

  it("only shows: it has no button, field or form", () => {
    const { container } = draw();
    expect(
      container.querySelectorAll("button, input, select, form"),
    ).toHaveLength(0);
  });
});

describe("draft-board edge cases: names and pictures", () => {
  it('says "Amigo sem nome" in every turn and after "Quem começa:"', () => {
    draw([player(1, ""), ...PLAYERS.filter((each) => each.position !== 1)]);
    expect(starter().textContent).toBe("Amigo sem nome");
    // One after "Quem começa:" and one in each of the five rounds.
    expect(screen.getAllByText("Amigo sem nome")).toHaveLength(6);
  });

  it("tells two friends of one name apart by their color", () => {
    draw([
      player(1, "Ana", 0),
      player(2, "Ana", 1),
      player(3, "Duda", 2),
      player(4, "Bia", 3),
    ]);
    const [first, second] = within(round(1))
      .getAllByRole("listitem")
      .map((item) => item.querySelector("[aria-hidden]")!.className);
    expect(first).not.toBe(second);
  });

  it("gives someone no longer on the list the neutral fill", () => {
    draw([
      player(1, "Caio", null),
      ...PLAYERS.filter((each) => each.position !== 1),
    ]);
    const fill = starter().querySelector("[aria-hidden]")!;
    expect(fill.classList.contains(avatar.neutral)).toBe(true);
  });

  it("replaces a photo that fails to load, in that place only", () => {
    const photo = "https://example.com/c.png";
    const { container } = draw([
      player(1, "Caio", 0, photo),
      ...PLAYERS.filter((each) => each.position !== 1),
    ]);
    expect(container.querySelectorAll("img")).toHaveLength(6);
    fireEvent.error(starter().querySelector("img")!);
    expect(starter().querySelector("img")).toBeNull();
    expect(starter().querySelector("[aria-hidden]")!.textContent).toBe("C");
    fireEvent.error(round(1).querySelector("img")!);
    expect(round(1).querySelector("img")).toBeNull();
    expect(container.querySelectorAll("img")).toHaveLength(4);
  });
});

describe("draft-board criterion 3: the way back", () => {
  it.each([
    [
      "the board",
      <DraftBoard key="b" year={2027} players={PLAYERS} {...NO_PICKS} />,
    ],
    ['"no draft" of a year', <NoDraft key="y" year={2028} />],
    ['"no draft" of a wrong address', <NoDraft key="n" year={null} />],
  ])('has one "Voltar ao início" link to `/` on %s', (_, view) => {
    render(view);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    const [back] = links;
    expect(back.textContent).toBe("Voltar ao início");
    expect(back.getAttribute("href")).toBe("/");
    expect(back.className).toBe(styles.secondary);
    const icon = back.querySelector("svg")!;
    expect(icon.classList.contains("lucide-arrow-left")).toBe(true);
    expect(icon.getAttribute("aria-hidden")).toBe("true");
  });
});

describe('draft-board criterion 4: "no draft"', () => {
  it("names a valid year that has no draft", () => {
    const { container } = render(<NoDraft year={2028} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Draft de 2028",
    );
    expect(container.querySelector("p")!.textContent).toBe(
      "Não há ordem sorteada para 2028.",
    );
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("says the address is of no draft when it has no valid year", () => {
    const { container } = render(<NoDraft year={null} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Draft");
    expect(container.querySelector("p")!.textContent).toBe(
      "Este endereço não é de nenhum draft.",
    );
  });
});
