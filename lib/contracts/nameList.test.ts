// The body `GET /api/names` answers with, as the list reads it.
import { describe, expect, it } from "vitest";
import { namesAnswer } from "./nameList";

describe("pick-from-list criterion 3: the answer with the names", () => {
  it.each([[["Elis Regina", "Pelé"]], [[]]])("accepts %j", (names) => {
    expect(namesAnswer.parse({ names })).toEqual({ names });
  });

  it.each([
    null,
    "Pelé",
    {},
    { names: null },
    { names: "Pelé" },
    { names: ["Pelé", 1] },
    { error: "UNAVAILABLE" },
  ])("refuses %j", (body) => {
    expect(namesAnswer.safeParse(body).success).toBe(false);
  });
});
