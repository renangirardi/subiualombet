// Criterion 4 of docs/features/draft-order.md, from the app's side: the source
// of the draw is `node:crypto`. The queries are fake, so that only it is seen.
import { randomInt } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeason } from "@/lib/db/seasons";
import { startDraft } from "./startDraft";

vi.mock("node:crypto", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:crypto")>();
  return { ...actual, randomInt: vi.fn(actual.randomInt) };
});
vi.mock("@/lib/db/seasons", () => ({
  findSeasons: async () => [],
  findFriends: async () =>
    ["ana", "bia", "caio", "duda"].map((id) => ({
      id,
      name: id,
      email: `${id}@example.com`,
    })),
  createSeason: vi.fn(async () => "season-id"),
}));

beforeEach(() => {
  vi.stubEnv(
    "ALLOWED_EMAILS",
    "ana@example.com,bia@example.com,caio@example.com,duda@example.com",
  );
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("draft-order criterion 4: the source of the draw", () => {
  it("draws with node:crypto's randomInt, and saves the order it gives", async () => {
    const answers = [1, 0, 1];
    vi.mocked(randomInt).mockImplementation((() =>
      answers.shift()!) as typeof randomInt);
    await startDraft("ana", 2026);
    expect(vi.mocked(randomInt).mock.calls).toEqual([[4], [3], [2]]);
    // ana bia caio duda, swapped by 3↔1, then 2↔0, then 1↔1.
    expect(vi.mocked(createSeason).mock.calls[0][0].playerIds).toEqual([
      "caio",
      "duda",
      "ana",
      "bia",
    ]);
  });

  it("never asks Math.random", async () => {
    const insecure = vi.spyOn(Math, "random");
    await startDraft("ana", 2026);
    expect(createSeason).toHaveBeenCalledOnce();
    expect(insecure).not.toHaveBeenCalled();
  });

  it("asks for no number when the year is refused", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await startDraft("ana", 2030)).toEqual({ failed: true });
    expect(randomInt).not.toHaveBeenCalled();
    expect(createSeason).not.toHaveBeenCalled();
  });
});
