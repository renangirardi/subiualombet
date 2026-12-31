// Criteria 5 and 6 of docs/features/draft-undo.md when the database fails:
// what the undo answers and logs, with no database at all.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { deleteSeason, findSeasons } from "@/lib/db/seasons";
import { undoDraftAction } from "./draftActions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/seasons", () => ({
  findSeasons: vi.fn(),
  deleteSeason: vi.fn(),
}));

const STARTED = "2026-06-01T12:00:00.000Z";
const SEASON = {
  year: 2026,
  createdAt: new Date(STARTED),
  players: [],
  picks: [],
  extraRounds: [],
};
const down = Object.assign(new Error("ana@example.com: no connection"), {
  code: "ECONNREFUSED",
});
const logged: string[] = [];

beforeEach(() => {
  logged.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  vi.mocked(getSignedInFriend).mockResolvedValue({
    id: "user-1",
    email: "ana@example.com",
    name: "Ana",
    imageUrl: null,
    listPosition: 0,
  });
  vi.mocked(findSeasons).mockResolvedValue([SEASON]);
  vi.mocked(deleteSeason).mockResolvedValue("season-1");
  for (const level of ["info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((line: string) => {
      logged.push(line);
    });
  }
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

function form(): FormData {
  const data = new FormData();
  data.set("year", "2026");
  data.set("startedAt", STARTED);
  return data;
}

const failure = {
  level: "error",
  event: "draft_undo_failed",
  code: "ECONNREFUSED",
  userId: "user-1",
  year: 2026,
};
const lines = () => logged.map((line) => JSON.parse(line));

describe("draft-undo: the database fails during an undo", () => {
  it.each([
    ["the drafts cannot be read", () => vi.mocked(findSeasons)],
    ["the deletion fails", () => vi.mocked(deleteSeason)],
  ])("answers failed and keeps the page when %s", async (_, query) => {
    query().mockRejectedValue(down);
    expect(await undoDraftAction(form())).toStrictEqual({ problem: "failed" });
    // Revalidating would replace the message with the unavailable page.
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(lines()).toEqual([failure]);
  });

  it("answers failed when the second look after an empty deletion fails", async () => {
    vi.mocked(deleteSeason).mockResolvedValue(null);
    vi.mocked(findSeasons)
      .mockResolvedValueOnce([SEASON])
      .mockRejectedValueOnce(down);
    expect(await undoDraftAction(form())).toStrictEqual({ problem: "failed" });
    expect(lines()).toEqual([failure]);
  });

  it("answers failed, logging no friend and no year, when neither is known", async () => {
    vi.mocked(getSignedInFriend).mockRejectedValue(new Error("down"));
    expect(await undoDraftAction(new FormData())).toStrictEqual({
      problem: "failed",
    });
    expect(deleteSeason).not.toHaveBeenCalled();
    expect(lines()).toEqual([{ level: "error", event: "draft_undo_failed" }]);
  });
});
