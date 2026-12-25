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
