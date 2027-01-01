import { describe, expect, it } from "vitest";
import { seasonAnswer } from "./seasonState";

const player = (position: number) => ({
  position,
  name: "Ana",
  imageUrl: null,
  listPosition: null,
});

const board = {
  year: 2027,
  startedAt: "2027-01-05T12:00:00.000Z",
  players: [1, 2, 3, 4].map(player),
  picks: ["Pelé"],
  onTurn: false,
  ownPosition: null,
};

describe("seasonAnswer", () => {
  it.each([
    ["no draft", { board: null }],
    ["a board", { board }],
  ])("accepts %s", (_, body) => {
    expect(seasonAnswer.parse(body)).toEqual(body);
  });

  it("drops what it does not know", () => {
    const sent = { board: { ...board, email: "ana@example.com" } };
    expect(seasonAnswer.parse(sent)).toEqual({ board });
  });

  it.each([
    ["no body", null],
    ["no board key", {}],
    ["an error body", { error: "UNAVAILABLE" }],
    ["a missing field", { board: { ...board, onTurn: undefined } }],
    ["a year as text", { board: { ...board, year: "2027" } }],
    ["three players", { board: { ...board, players: [1, 2, 3].map(player) } }],
    ["21 picks", { board: { ...board, picks: Array(21).fill("x") } }],
    ["a pick that is not text", { board: { ...board, picks: [1] } }],
    ["a fractional place", { board: { ...board, ownPosition: 1.5 } }],
  ])("rejects %s", (_, body) => {
    expect(seasonAnswer.safeParse(body).success).toBe(false);
  });
});

describe("seasonAnswer with extra rounds", () => {
  const picks = (count: number) => Array(count).fill("x");
  const parse = (change: object) =>
    seasonAnswer.safeParse({ board: { ...board, ...change } });

  it.each([
    [1, 24],
    [11, 64],
  ])("accepts, with %i rounds, %i picks", (extraRounds, count) => {
    const sent = { extraRounds, extraClosed: false, picks: picks(count) };
    expect(parse(sent).data?.board).toMatchObject(sent);
  });

  it.each([
    ["more picks than turns", { extraRounds: 1, picks: picks(25) }],
    ["no round at all as a number", { extraRounds: 0 }],
    ["twelve rounds", { extraRounds: 12 }],
    ["a closing that is not a boolean", { extraClosed: "yes" }],
  ])("rejects %s", (_, change) => {
    expect(parse(change).success).toBe(false);
  });
});
