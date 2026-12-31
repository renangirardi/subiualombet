// docs/features/captain-choice.md: what one friend is told of the four captains
// (criteria 2 and 4), and steps 3 to 8 of "The request" (criterion 3).
import { describe, expect, it } from "vitest";
import { overView, planCaptain, type CaptainSeason } from "./captain";
import type { BoardView } from "./draftState";

const STARTED = "2027-01-05T12:00:00.000Z";
const NAMES = ["Caio", "Ana", "Duda", "Bia"];
const PICKS = Array.from({ length: 20 }, (_, i) => `Nome ${i + 1}`);
const PLAYERS = NAMES.map((name, index) => ({
  position: index + 1,
  name,
  imageUrl: null,
  listPosition: index,
}));

const board = (ownPosition: number | null): BoardView => ({
  year: 2027,
  startedAt: STARTED,
  players: PLAYERS,
  picks: PICKS,
  onTurn: false,
  ownPosition,
});

/** The stored captains by place, Caio's first, given out of order. */
const stored = (...turns: (number | null)[]) =>
  turns.map((number, index) => ({ position: index + 1, number })).reverse();

const told = (view: ReturnType<typeof overView>) =>
  view.friends.map(({ player, chosen, captain }) => [
    player.name,
    chosen,
    captain,
  ]);

describe("captain-choice: a player who has not chosen", () => {
  it.each<[number, number[]]>([
    [1, [1, 8, 9, 16, 17]],
    [2, [2, 7, 10, 15, 18]],
    [3, [3, 6, 11, 14, 19]],
    [4, [4, 5, 12, 13, 20]],
  ])("offers place %i its own five names, in turn order", (place, turns) => {
    const view = overView(board(place), stored(null, null, null, null));
    expect(view.own).toStrictEqual({
      names: turns.map((number) => ({ number, name: `Nome ${number}` })),
    });
  });

  it("is told who has chosen, and no captain", () => {
    const view = overView(board(1), stored(null, 7, 3, null));
    expect(told(view)).toStrictEqual([
      ["Caio", false, null],
      ["Ana", true, null],
      ["Duda", true, null],
      ["Bia", false, null],
    ]);
    // Nothing anywhere in the view tells which pick another friend chose.
    expect(overView(board(1), stored(null, 18, 19, null))).toStrictEqual(view);
  });
});

describe("captain-choice: who may see the captains", () => {
  it.each([
    ["a player who has chosen", 1, { captain: "Nome 8" }],
    ["someone who is not a player", null, null],
  ])("names them to %s", (_, place, own) => {
    const view = overView(board(place), stored(8, 7, null, null));
    expect(view.own).toStrictEqual(own);
    expect(told(view)).toStrictEqual([
      ["Caio", true, "Nome 8"],
      ["Ana", true, "Nome 7"],
      ["Duda", false, null],
      ["Bia", false, null],
    ]);
  });

  it("takes a player with no stored row as not having chosen", () => {
    const view = overView(board(null), []);
    expect(view.friends.every((each) => !each.chosen)).toBe(true);
  });

  it.each<[string, number | null, (number | null)[], boolean]>([
    ["another friend has none", 1, [8, 7, 3, null], true],
    ["only one's own is missing", 1, [null, 7, 3, 4], false],
    ["all four have one", 1, [8, 7, 3, 4], false],
    ["one is missing, to who is not a player", null, [null, 7, 3, 4], true],
  ])("waits only when %s", (_, place, turns, waiting) => {
    expect(overView(board(place), stored(...turns)).waiting).toBe(waiting);
  });
});

describe("season-lists: each friend's names", () => {
  const namesAt = (...turns: number[]) => turns.map((turn) => `Nome ${turn}`);

  it.each<[string, number | null]>([
    ["a player", 3],
    ["someone who is not a player", null],
  ])("are all 20 for %s, each friend's five in turn order", (_, place) => {
    const view = overView(board(place), stored(8, null, null, null));
    expect(view.friends.map((each) => each.names)).toStrictEqual([
      namesAt(1, 8, 9, 16, 17),
      namesAt(2, 7, 10, 15, 18),
      namesAt(3, 6, 11, 14, 19),
      namesAt(4, 5, 12, 13, 20),
    ]);
  });

  it("do not put the captain first", () => {
    const view = overView(board(null), stored(17, 18, 19, 20));
    expect(view.friends[0].names).toStrictEqual(namesAt(1, 8, 9, 16, 17));
  });
});

const EMAILS = NAMES.map((name) => `${name.toLowerCase()}@example.com`);
const [CAIO, ANA] = EMAILS;

const season = (picks = 20, caio: number | null = null): CaptainSeason => ({
  createdAt: new Date(STARTED),
  players: EMAILS.map((email, index) => ({
    position: index + 1,
    user: { email },
    captainPick: index === 0 && caio !== null ? { number: caio } : null,
  })),
  _count: { picks },
});

const asked = (email: string, number: number, startedAt = STARTED) => ({
  email,
  number,
  startedAt,
});

describe("captain-choice: what to do about a choice", () => {
  it.each([1, 8, 9, 16, 17])("saves Caio's own turn %i", (number) => {
    expect(planCaptain(season(), asked(CAIO, number))).toBe("save");
  });

  it("is undone without a draft, before anything about the friend", () => {
    expect(planCaptain(null, asked("eva@example.com", 2))).toBe("undone");
  });

  it("is undone for a draft saved at another moment", () => {
    const later = asked("eva@example.com", 2, "2027-01-05T12:00:00.001Z");
    expect(planCaptain(season(19, 1), later)).toBe("undone");
  });

  it("refuses who is not a player, before looking at the picks", () => {
    const eva = asked("eva@example.com", 2);
    expect(planCaptain(season(19), eva)).toBe("not_a_player");
  });

  it("refuses a draft of 19 picks, before looking at the turn", () => {
    expect(planCaptain(season(19), asked(CAIO, 2))).toBe("not_over");
  });

  it.each([null, 1])(
    "refuses another friend's turn, with Caio's captain at %s",
    (captain) => {
      expect(planCaptain(season(20, captain), asked(CAIO, 2))).toBe(
        "not_own_pick",
      );
    },
  );

  it("counts the same pick again as saved", () => {
    expect(planCaptain(season(20, 8), asked(CAIO, 8))).toBe("saved");
  });

  it("answers already_chosen to another pick", () => {
    expect(planCaptain(season(20, 1), asked(CAIO, 8))).toBe("already_chosen");
  });

  it("lets another friend choose after Caio has", () => {
    expect(planCaptain(season(20, 1), asked(ANA, 2))).toBe("save");
  });
});

describe("extra-round criterion 5: the captain and extra names", () => {
  const picks = [...PICKS, "Extra 21", "Extra 22", "Extra 23", "Extra 24"];
  const view = overView(
    { ...board(1), picks, extraRounds: 1 },
    stored(null, null, null, null),
  );

  it("offers Caio the first five of his six names", () => {
    expect(view.friends[0].names).toHaveLength(6);
    const own = view.own as { names: { number: number }[] };
    expect(own.names.map((name) => name.number)).toEqual([1, 8, 9, 16, 17]);
    expect(view.extraRounds).toBe(1);
  });

  it("refuses an own turn above 20", () => {
    expect(planCaptain(season(24), asked(CAIO, 24))).toBe("not_own_pick");
  });
});
