import { describe, expect, it } from "vitest";
import { homeAnswer } from "./homeState";

const player = (position: number) => ({
  position,
  name: "Ana",
  imageUrl: null,
  listPosition: null,
});

const order = {
  year: 2027,
  startedAt: "2027-01-05T12:00:00.000Z",
  players: [1, 2, 3, 4].map(player),
  hasPicks: false,
};
const waiting = { kind: "waiting", names: ["Ana"], missing: 3 };
const ready = { kind: "ready", years: [2027, 2028] };

describe("homeAnswer", () => {
  it.each([
    ["neither order nor start", { draft: { order: null, start: null } }],
    ["someone missing", { draft: { order: null, start: waiting } }],
    ["an order and a start", { draft: { order, start: ready } }],
  ])("accepts %s", (_, body) => {
    expect(homeAnswer.parse(body)).toEqual(body);
  });

  it("drops what it does not know", () => {
    const sent = {
      draft: { order: { ...order, id: "x" }, start: null, email: "a@b.c" },
    };
    expect(homeAnswer.parse(sent)).toEqual({
      draft: { order, start: null },
    });
  });

  it.each([
    ["no body", null],
    ["no draft key", {}],
    ["a null draft", { draft: null }],
    ["an error body", { error: "UNAVAILABLE" }],
    ["no start key", { draft: { order: null } }],
    [
      "an order without hasPicks",
      { draft: { order: { ...order, hasPicks: undefined }, start: null } },
    ],
    [
      "three players",
      {
        draft: {
          order: { ...order, players: [1, 2, 3].map(player) },
          start: null,
        },
      },
    ],
    [
      "a year as text",
      { draft: { order: { ...order, year: "2027" }, start: null } },
    ],
    [
      "an unknown kind of start",
      { draft: { order: null, start: { kind: "later" } } },
    ],
    [
      "a waiting start with no count",
      { draft: { order: null, start: { kind: "waiting", names: [] } } },
    ],
    [
      "a ready start with years as text",
      { draft: { order: null, start: { kind: "ready", years: ["2027"] } } },
    ],
  ])("rejects %s", (_, body) => {
    expect(homeAnswer.safeParse(body).success).toBe(false);
  });
});
