// Criteria 4 and 6 of docs/features/scoreboard.md, in the section itself: each
// cell of "Who is ahead, or who won", and what is read.
import { render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { overOf } from "@/testing/captainRoom.harness";
import { dead, withDeaths } from "@/testing/deathRoom.harness";
import { readScoreboard, SCORE_TEXTS } from "@/testing/scoreboard.harness";
import { Scoreboard } from "./Scoreboard";

type Options = Parameters<typeof withDeaths>[0];

/** The view of Caio, with no captain. */
const notChosen = (options: Options) =>
  withDeaths({ captains: [null, 2, 3, 4], ...options });
const chosen = (options: Options) =>
  withDeaths({ captains: [1, 2, 3, 4], ...options });
const notPlayer = (options: Options) => chosen({ own: null, ...options });

const read = (view: ReturnType<typeof overOf>, yearOver: boolean) =>
  readScoreboard(
    renderToStaticMarkup(<Scoreboard view={view} yearOver={yearOver} />),
  )!;

// Ana's captain, turn 2, alone; then turn 3, Duda's captain, with it.
const ONE = dead(2);
const TIE = dead(2, 3);
const ZERO = "Zero a zero! Ninguém pontuou em 2027, então os quatro venceram.";

describe("scoreboard criterion 4: each cell of who is ahead or won", () => {
  it.each([
    ["a player who has not chosen", notChosen],
    ["a player who has chosen", chosen],
    ["a friend who is not a player", notPlayer],
  ])("tells %s of a year with no death, running and over", (_, viewOf) => {
    expect(read(viewOf({}), false).verdict).toBe(SCORE_TEXTS.noDeath);
    expect(read(viewOf({}), true).verdict).toBe(ZERO);
  });

  it.each([
    ["one", ONE, "Na frente, sem o ponto extra dos capitães: Ana."],
    [
      "a tie",
      TIE,
      "Empatados na frente, sem o ponto extra dos capitães: Ana e Duda.",
    ],
  ])("tells who has not chosen who is ahead, for %s", (_, deaths, sentence) => {
    expect(read(notChosen({ deaths }), false).verdict).toBe(sentence);
  });

  it.each([
    ["one", ONE],
    ["a tie", TIE],
  ])(
    "names nobody to who has not chosen once the year is over, for %s",
    (_, deaths) => {
      expect(read(notChosen({ deaths }), true).verdict).toBe(
        SCORE_TEXTS.chooseFirst,
      );
    },
  );

  it.each([
    ["a player who has chosen", "one", chosen, ONE, "Ana."],
    ["a player who has chosen", "a tie", chosen, TIE, "Ana e Duda."],
    ["a friend who is not a player", "one", notPlayer, ONE, "Ana."],
    ["a friend who is not a player", "a tie", notPlayer, TIE, "Ana e Duda."],
  ])("tells %s who is ahead and who won, for %s", (...row) => {
    const [, many, viewOf, deaths, names] = row;
    const tie = many === "a tie";
    expect(read(viewOf({ deaths }), false).verdict).toBe(
      `${tie ? "Empatados na frente" : "Na frente"}: ${names}`,
    );
    expect(read(viewOf({ deaths }), true).verdict).toBe(
      `${tie ? "Venceram" : "Venceu"} em 2027: ${names}`,
    );
  });

  it("names three in draft order", () => {
    const view = chosen({ deaths: dead(4, 3, 2) });
    expect(read(view, false).verdict).toBe(
      "Empatados na frente: Ana, Duda e Bia.",
    );
  });
});

describe("scoreboard: a tie that only the captains break", () => {
  // Ana's captain and one of Duda's other names.
  const deaths = dead(2, 6);

  it("shows the tie, and says the extra points are missing, before one's choice", () => {
    const board = read(notChosen({ deaths }), false);
    expect(board.rules).toBe(SCORE_TEXTS.beforeChoice);
    expect(board.verdict).toBe(
      "Empatados na frente, sem o ponto extra dos capitães: Ana e Duda.",
    );
  });

  it("shows Ana alone ahead after it", () => {
    const board = read(chosen({ deaths }), false);
    expect(board.rules).toBe(SCORE_TEXTS.rules);
    expect(board.verdict).toBe("Na frente: Ana.");
    expect(board.friends.slice(0, 2)).toStrictEqual([
      "Ana 1º lugar 2 pontos",
      "Duda 2º lugar 1 ponto",
    ]);
  });
});

describe("scoreboard criterion 6: what is read", () => {
  it("has a level 2 heading and an ordered list of name, place and points", () => {
    render(<Scoreboard view={chosen({ deaths: ONE })} yearOver={false} />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
      "Placar",
    );
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    const list = screen.getByRole("list");
    expect(list.tagName).toBe("OL");
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(4);
    // The first child is the picture, hidden from readers.
    expect(items[0].firstElementChild!.getAttribute("aria-hidden")).toBe(
      "true",
    );
    expect(items[0].lastElementChild!.textContent).toBe(
      "Ana 1º lugar 2 pontos",
    );
  });

  it("is not announced when it changes", () => {
    const { container } = render(
      <Scoreboard view={chosen({ deaths: ONE })} yearOver={false} />,
    );
    expect(
      container.querySelector('[aria-live], [role="status"], [role="alert"]'),
    ).toBeNull();
  });

  it("calls a friend with no name Amigo sem nome, in the sentence too", () => {
    const names = ["Caio", "", "Duda", "Bia"];
    const board = read(chosen({ names, deaths: ONE }), false);
    expect(board.verdict).toBe("Na frente: Amigo sem nome.");
    expect(board.friends[0]).toBe("Amigo sem nome 1º lugar 2 pontos");
  });

  it("names two friends of one name alike", () => {
    const names = ["Caio", "Ana", "Ana", "Bia"];
    const board = read(chosen({ names, deaths: TIE }), false);
    expect(board.verdict).toBe("Empatados na frente: Ana e Ana.");
  });

  it("keeps a friend's name that looks like markup as text", () => {
    const names = ["Caio", "<b>x</b>", "Duda", "Bia"];
    const { container } = render(
      <Scoreboard view={chosen({ names, deaths: ONE })} yearOver={false} />,
    );
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getAllByRole("listitem")[0].textContent).toContain(
      "<b>x</b>",
    );
  });

  it("holds no picked name", () => {
    const { container } = render(
      <Scoreboard view={chosen({ deaths: TIE })} yearOver />,
    );
    expect(container.textContent).not.toContain("Famoso");
  });
});

describe("scoreboard: the highlighted friends", () => {
  /** The names whose item is drawn unlike the last one, which never leads. */
  function lit(view: ReturnType<typeof overOf>, yearOver: boolean) {
    const { container, unmount } = render(
      <Scoreboard view={view} yearOver={yearOver} />,
    );
    const names = [...container.querySelectorAll("li")]
      .filter((item) => /_first_/.test(item.className))
      .map((item) => item.querySelector("span[class*='_name_']")!.textContent);
    unmount();
    return names;
  }

  it.each([
    ["ahead", false],
    ["won", true],
  ])("are those the %s sentence names", (_, yearOver) => {
    expect(lit(chosen({ deaths: TIE }), yearOver)).toEqual(["Ana", "Duda"]);
  });

  it("are nobody when the sentence names nobody", () => {
    expect(lit(chosen({}), false)).toEqual([]);
    expect(lit(notChosen({ deaths: TIE }), true)).toEqual([]);
  });
});
