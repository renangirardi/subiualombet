import { describe, expect, it } from "vitest";
import { drawOrder, type RandomInt } from "./drawOrder";

const FRIENDS = ["ana", "bia", "caio", "duda"];

type Run = { order: string[]; weight: number };

/**
 * Runs the draw once for every sequence of answers its source can give, without
 * assuming how many questions it asks. `weight` is the chance of the sequence.
 */
function everyRun(answers: number[] = []): Run[] {
  let asked = 0;
  let weight = 1;
  let open: number | null = null;
  const source: RandomInt = (bound) => {
    weight /= bound;
    if (asked < answers.length) return answers[asked++];
    open ??= bound;
    asked++;
    return 0;
  };
  const order = drawOrder(FRIENDS, source);
  if (open === null) return [{ order, weight }];
  return Array.from({ length: open }, (_, answer) =>
    everyRun([...answers, answer]),
  ).flat();
}

describe("draft-order criterion 4: a fair draw", () => {
  it("gives each of the 24 orders equally often over every answer sequence", () => {
    const chances = new Map<string, number>();
    for (const { order, weight } of everyRun()) {
      const key = order.join();
      chances.set(key, (chances.get(key) ?? 0) + weight);
    }
    expect(chances.size).toBe(24);
    for (const [order, chance] of chances) {
      expect(chance, order).toBeCloseTo(1 / 24, 12);
    }
  });

  it("keeps each friend exactly once, whatever the source answers", () => {
    for (const { order } of everyRun()) {
      expect([...order].sort()).toEqual(FRIENDS);
    }
  });

  it("leaves the list it was given as it was", () => {
    const given = [...FRIENDS];
    drawOrder(given, () => 0);
    expect(given).toEqual(FRIENDS);
  });

  it.each([[[]], [["ana"]]])("asks nothing to order %j", (items) => {
    const source = () => {
      throw new Error("asked");
    };
    expect(drawOrder(items, source)).toEqual(items);
  });
});
