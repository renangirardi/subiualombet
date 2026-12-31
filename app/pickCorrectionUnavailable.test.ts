// The edge case "Logs" and step 9 of docs/features/pick-correction.md when the
// database fails or another request comes first: what a correction answers and
// logs. The database is a stand-in.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { findName } from "@/lib/db/names";
import { saveCorrection } from "@/lib/db/picks";
import { findSeasons } from "@/lib/db/seasons";
import { correctAction } from "./draftActions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/names", () => ({ findName: vi.fn() }));
vi.mock("@/lib/db/picks", () => ({ saveCorrection: vi.fn() }));
vi.mock("@/lib/db/seasons", () => ({ findSeasons: vi.fn() }));

const STARTED = "2027-06-01T12:00:00.000Z";
const user = (email: string) => ({ email, name: "", imageUrl: null });
/** A draft whose turn 1, Ana's, has this name, and turn 2 perhaps another. */
const season = (name: string, second?: string) => ({
  year: 2027,
  createdAt: new Date(STARTED),
  players: [
    { position: 1, user: user("ana@example.com") },
    { position: 2, user: user("bia@example.com") },
  ],
  picks: [name, ...(second ? [second] : [])].map((each, index) => ({
    number: index + 1,
    name: each,
    normalizedName: each.toLowerCase(),
  })),
  extraRounds: [],
});
const STORED = season("Pele");

const failing = (code: string) =>
  Object.assign(new Error("ana@example.com: Pele Elis"), { code });
const logged: string[] = [];
const lines = () => logged.map((line) => JSON.parse(line));

beforeEach(() => {
  logged.length = 0;
  vi.mocked(getSignedInFriend).mockResolvedValue({
    id: "user-1",
    email: "ana@example.com",
    name: "Ana",
    imageUrl: null,
    listPosition: 0,
  });
  vi.mocked(findSeasons).mockResolvedValue([STORED]);
  vi.mocked(findName).mockResolvedValue("Elis");
  vi.mocked(saveCorrection).mockResolvedValue("season-1");
  for (const level of ["info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((line: string) => {
      logged.push(line);
    });
  }
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

function form(): FormData {
  const data = new FormData();
  data.set("year", "2027");
  data.set("startedAt", STARTED);
  data.set("number", "1");
  data.set("current", "Pele");
  data.set("name", "Elis");
  return data;
}

const failure = (code?: string) => [
  {
    level: "error",
    event: "draft_correction_failed",
    ...(code && { code }),
    userId: "user-1",
    year: 2027,
  },
];

const FAILED = { problem: "failed" };

describe("pick-correction: the database fails", () => {
  it.each([
    ["the draft cannot be read", () => vi.mocked(findSeasons)],
    ["the save fails", () => vi.mocked(saveCorrection)],
  ])("answers failed and keeps the page when %s", async (_, query) => {
    query().mockRejectedValue(failing("ECONNREFUSED"));
    expect(await correctAction(form())).toStrictEqual(FAILED);
    // Revalidating would replace the message with the unavailable page.
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(lines()).toStrictEqual(failure("ECONNREFUSED"));
  });

  it("logs the save's own error when the second look fails too", async () => {
    vi.mocked(saveCorrection).mockRejectedValue(failing("P2002"));
    vi.mocked(findSeasons)
      .mockResolvedValueOnce([STORED])
      .mockRejectedValueOnce(failing("ECONNREFUSED"));
    expect(await correctAction(form())).toStrictEqual(FAILED);
    expect(lines()).toStrictEqual(failure("P2002"));
  });

  it("answers failed, saving once, when the refused save still reads as savable", async () => {
    vi.mocked(saveCorrection).mockRejectedValue(failing("40P01"));
    expect(await correctAction(form())).toStrictEqual(FAILED);
    expect(saveCorrection).toHaveBeenCalledTimes(1);
    expect(lines()).toStrictEqual(failure("40P01"));
  });

  it("answers failed when no row changed but it still reads as savable", async () => {
    vi.mocked(saveCorrection).mockResolvedValue(null);
    expect(await correctAction(form())).toStrictEqual(FAILED);
    expect(saveCorrection).toHaveBeenCalledTimes(1);
    expect(lines()).toStrictEqual(failure());
  });

  it("logs no friend when the access check fails, only the year asked", async () => {
    vi.mocked(getSignedInFriend).mockRejectedValue(failing("ECONNREFUSED"));
    expect(await correctAction(form())).toStrictEqual(FAILED);
    expect(saveCorrection).not.toHaveBeenCalled();
    expect(lines()).toStrictEqual([
      {
        level: "error",
        event: "draft_correction_failed",
        code: "ECONNREFUSED",
        year: 2027,
      },
    ]);
  });

  it("logs no friend and no year when neither is known", async () => {
    vi.mocked(getSignedInFriend).mockRejectedValue(new Error("down"));
    expect(await correctAction(new FormData())).toStrictEqual(FAILED);
    expect(lines()).toStrictEqual([
      { level: "error", event: "draft_correction_failed" },
    ]);
  });
});

describe("pick-correction: a save refused by another request is decided again", () => {
  it.each([
    ["this same name is stored", [season("Elis")], null],
    ["the pick has another name", [season("Gal")], "changed"],
    ["another pick has this name", [season("Pele", "Elis")], "name_taken"],
    ["the draft is gone", [], "undone"],
  ])("answers from what is stored when %s", async (_, found, problem) => {
    vi.mocked(saveCorrection).mockRejectedValue(failing("P2002"));
    vi.mocked(findSeasons)
      .mockResolvedValueOnce([STORED])
      .mockResolvedValueOnce(found);
    expect(await correctAction(form())).toStrictEqual({ problem });
    expect(saveCorrection).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027/draft");
    expect(lines()).toEqual([]);
  });
});
