// The edge case "Logs" and step 9 of docs/features/draft-picks.md when the
// database fails or another request comes first: what a pick, and an undo of a
// draft, answer and log. The database is a stand-in.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { findName } from "@/lib/db/names";
import { savePick } from "@/lib/db/picks";
import { deleteSeason, findSeasons } from "@/lib/db/seasons";
import { pickAction, undoDraftAction } from "./draftActions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/names", () => ({ findName: vi.fn() }));
vi.mock("@/lib/db/picks", () => ({ savePick: vi.fn() }));
vi.mock("@/lib/db/seasons", () => ({
  findSeasons: vi.fn(),
  deleteSeason: vi.fn(),
}));

const STARTED = "2027-06-01T12:00:00.000Z";
const user = (email: string) => ({ email, name: "", imageUrl: null });
const EMPTY = {
  year: 2027,
  createdAt: new Date(STARTED),
  players: [
    { position: 1, user: user("ana@example.com") },
    { position: 2, user: user("bia@example.com") },
  ],
  picks: [] as { number: number; name: string; normalizedName: string }[],
  extraRounds: [],
};
const season = (number: number, name: string) => ({
  ...EMPTY,
  picks: [{ number, name, normalizedName: name.toLowerCase() }],
});
const NEWER = { ...season(1, "Gal"), createdAt: new Date("2027-06-02") };

const failing = (code: string) =>
  Object.assign(new Error("ana@example.com: Elis"), { code });
const logged: string[] = [];
const lines = () => logged.map((line) => JSON.parse(line));

beforeEach(() => {
  logged.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
  vi.mocked(getSignedInFriend).mockResolvedValue({
    id: "user-1",
    email: "ana@example.com",
    name: "Ana",
    imageUrl: null,
    listPosition: 0,
  });
  vi.mocked(findSeasons).mockResolvedValue([EMPTY]);
  vi.mocked(findName).mockResolvedValue("Elis");
  vi.mocked(savePick).mockResolvedValue("season-1");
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

function form(name?: string): FormData {
  const data = new FormData();
  data.set("year", "2027");
  data.set("startedAt", STARTED);
  if (name !== undefined) {
    data.set("number", "1");
    data.set("name", name);
  }
  return data;
}

const failure = (code?: string) => [
  {
    level: "error",
    event: "draft_pick_failed",
    ...(code && { code }),
    userId: "user-1",
    year: 2027,
  },
];

describe("draft-picks: the database fails during a pick", () => {
  it.each([
    ["the draft cannot be read", () => vi.mocked(findSeasons)],
    ["the save fails", () => vi.mocked(savePick)],
  ])("answers failed and keeps the page when %s", async (_, query) => {
    query().mockRejectedValue(failing("ECONNREFUSED"));
    expect(await pickAction(form("Elis"))).toStrictEqual({ problem: "failed" });
    // Revalidating would replace the message with the unavailable page.
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(lines()).toStrictEqual(failure("ECONNREFUSED"));
  });

  it("logs the save's own error when the second look fails too", async () => {
    vi.mocked(savePick).mockRejectedValue(failing("P2002"));
    vi.mocked(findSeasons)
      .mockResolvedValueOnce([EMPTY])
      .mockRejectedValueOnce(failing("ECONNREFUSED"));
    expect(await pickAction(form("Elis"))).toStrictEqual({ problem: "failed" });
    expect(lines()).toStrictEqual(failure("P2002"));
  });

  it("answers failed when the draft is not found but still reads as savable", async () => {
    vi.mocked(savePick).mockResolvedValue(null);
    expect(await pickAction(form("Elis"))).toStrictEqual({ problem: "failed" });
    expect(savePick).toHaveBeenCalledTimes(1);
    expect(lines()).toStrictEqual(failure());
  });

  it("logs no friend and no year when neither is known", async () => {
    vi.mocked(getSignedInFriend).mockRejectedValue(new Error("down"));
    expect(await pickAction(new FormData())).toStrictEqual({
      problem: "failed",
    });
    expect(savePick).not.toHaveBeenCalled();
    expect(lines()).toStrictEqual([
      { level: "error", event: "draft_pick_failed" },
    ]);
  });
});

describe("draft-picks: a save refused by another request is decided again", () => {
  it.each([
    ["this same pick is stored", [season(1, "Elis")], null],
    ["the turn has another name", [season(1, "Gal")], "turn_over"],
    ["another turn has this name", [season(2, "Elis")], "turn_over"],
    ["the draft is gone", [], "undone"],
  ])("answers from what is stored when %s", async (_, found, problem) => {
    vi.mocked(savePick).mockRejectedValue(failing("P2002"));
    vi.mocked(findSeasons)
      .mockResolvedValueOnce([EMPTY])
      .mockResolvedValueOnce(found);
    expect(await pickAction(form("Elis"))).toStrictEqual({ problem });
    expect(savePick).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027/draft");
    // A lost answer, a turn or a draft gone: nothing to log.
    expect(lines()).toEqual([]);
  });
});

describe("draft-picks: an undo whose deletion fails", () => {
  beforeEach(() => {
    vi.mocked(deleteSeason).mockRejectedValue(failing("P2003"));
  });

  it("answers picked when the same draft now has a pick", async () => {
    vi.mocked(findSeasons)
      .mockResolvedValueOnce([EMPTY])
      .mockResolvedValueOnce([season(1, "Elis")]);
    expect(await undoDraftAction(form())).toStrictEqual({ problem: "picked" });
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(lines()).toStrictEqual([
      {
        level: "warn",
        event: "draft_undo_refused",
        userId: "user-1",
        reason: "has_picks",
      },
    ]);
  });

  it.each([
    ["still has none", () => Promise.resolve([EMPTY])],
    ["is replaced by one with a pick", () => Promise.resolve([NEWER])],
    ["is gone", () => Promise.resolve([])],
    ["cannot be read", () => Promise.reject(failing("ECONNREFUSED"))],
  ])(
    "answers failed, with the deletion's error, when the draft %s",
    async (_, look) => {
      vi.mocked(findSeasons)
        .mockResolvedValueOnce([EMPTY])
        .mockImplementationOnce(look as never);
      expect(await undoDraftAction(form())).toStrictEqual({
        problem: "failed",
      });
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(lines()).toStrictEqual([
        {
          level: "error",
          event: "draft_undo_failed",
          code: "P2003",
          userId: "user-1",
          year: 2027,
        },
      ]);
    },
  );
});
