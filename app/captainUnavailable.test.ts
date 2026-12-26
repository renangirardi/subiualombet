// The edge case "Logs" and step 9 of docs/features/captain-choice.md when the
// database fails or another request comes first: what a choice answers and
// logs. The database is a stand-in.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { findCaptainSeason, saveCaptain } from "@/lib/db/captains";
import { captainAction } from "./captainActions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/captains", () => ({
  findCaptainSeason: vi.fn(),
  saveCaptain: vi.fn(),
}));

type Season = NonNullable<Awaited<ReturnType<typeof findCaptainSeason>>>;

const STARTED = "2027-06-01T12:00:00.000Z";

/** Ana is in the second place, whose first turn is 2. */
const season = (captain: number | null = null, picks = 20): Season => ({
  createdAt: new Date(STARTED),
  players: ["caio", "ana"].map((name, index) => ({
    position: index + 1,
    user: { email: `${name}@example.com` },
    captainPick: index === 1 && captain !== null ? { number: captain } : null,
  })),
  _count: { picks },
});
const NEWER = { ...season(), createdAt: new Date("2027-06-02") };

const failing = (code: string) =>
  Object.assign(new Error("ana@example.com: Elis"), { code });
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
  vi.mocked(findCaptainSeason).mockResolvedValue(season());
  vi.mocked(saveCaptain).mockResolvedValue("season-1");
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

function form(number = "2"): FormData {
  const data = new FormData();
  data.set("year", "2027");
  data.set("startedAt", STARTED);
  data.set("number", number);
  return data;
}

const failure = (code?: string) => [
  {
    level: "error",
    event: "captain_failed",
    ...(code && { code }),
    userId: "user-1",
    year: 2027,
  },
];

describe("captain-choice: a choice that saves", () => {
  it("saves in the draft it read, at the chooser's place", async () => {
    expect(await captainAction(form("7"))).toStrictEqual({ problem: null });
    expect(saveCaptain).toHaveBeenCalledWith({
      year: 2027,
      createdAt: new Date(STARTED),
      position: 2,
      number: 7,
    });
    expect(lines()).toStrictEqual([
      {
        level: "info",
        event: "captain_saved",
        userId: "user-1",
        seasonId: "season-1",
        year: 2027,
      },
    ]);
  });
});

describe("captain-choice: the database fails during a choice", () => {
  it.each([
    ["the draft cannot be read", () => vi.mocked(findCaptainSeason)],
    ["the save fails", () => vi.mocked(saveCaptain)],
  ])("answers failed and keeps the page when %s", async (_, query) => {
    query().mockRejectedValue(failing("ECONNREFUSED"));
    expect(await captainAction(form())).toStrictEqual({ problem: "failed" });
    // Revalidating would replace the message with the unavailable page.
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(lines()).toStrictEqual(failure("ECONNREFUSED"));
  });

  it("logs the save's own error when the second look fails too", async () => {
    vi.mocked(saveCaptain).mockRejectedValue(failing("P2003"));
    vi.mocked(findCaptainSeason)
      .mockResolvedValueOnce(season())
      .mockRejectedValueOnce(failing("ECONNREFUSED"));
    expect(await captainAction(form())).toStrictEqual({ problem: "failed" });
    expect(lines()).toStrictEqual(failure("P2003"));
  });

  it.each([
    [
      "is refused",
      () => vi.mocked(saveCaptain).mockRejectedValue(failing("X")),
    ],
    ["changes no row", () => vi.mocked(saveCaptain).mockResolvedValue(null)],
  ])(
    "answers failed, saving once, when the save %s and could be tried again",
    async (_, arrange) => {
      arrange();
      expect(await captainAction(form())).toStrictEqual({ problem: "failed" });
      expect(saveCaptain).toHaveBeenCalledTimes(1);
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(lines()).toMatchObject([{ event: "captain_failed" }]);
    },
  );

  it("logs no friend when the friend cannot be read", async () => {
    vi.mocked(getSignedInFriend).mockRejectedValue(new Error("down"));
    expect(await captainAction(form())).toStrictEqual({ problem: "failed" });
    expect(saveCaptain).not.toHaveBeenCalled();
    expect(lines()).toStrictEqual([
      { level: "error", event: "captain_failed", year: 2027 },
    ]);
  });

  it("logs neither friend nor year when neither is known", async () => {
    vi.mocked(getSignedInFriend).mockRejectedValue(new Error("down"));
    expect(await captainAction(new FormData())).toStrictEqual({
      problem: "failed",
    });
    expect(lines()).toStrictEqual([
      { level: "error", event: "captain_failed" },
    ]);
  });
});

describe("captain-choice: a save that another request came before", () => {
  it.each([
    ["this same pick is stored", season(2), null, []],
    ["another pick is stored", season(7), "already_chosen", []],
    ["the draft is gone", null, "undone", []],
    ["a newer draft is there", NEWER, "undone", []],
    ["the draft has fewer picks", season(null, 19), "failed", ["not_over"]],
  ])("answers from what is stored when %s", async (_, found, problem, why) => {
    vi.mocked(saveCaptain).mockResolvedValue(null);
    vi.mocked(findCaptainSeason)
      .mockResolvedValueOnce(season())
      .mockResolvedValueOnce(found);
    expect(await captainAction(form())).toStrictEqual({ problem });
    expect(saveCaptain).toHaveBeenCalledTimes(1);
    expect(lines().map((line) => line.reason)).toEqual(why);
  });

  it("does so after a refusal by the database too", async () => {
    vi.mocked(saveCaptain).mockRejectedValue(failing("P2002"));
    vi.mocked(findCaptainSeason)
      .mockResolvedValueOnce(season())
      .mockResolvedValueOnce(season(7));
    expect(await captainAction(form())).toStrictEqual({
      problem: "already_chosen",
    });
    expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027");
    expect(lines()).toEqual([]);
  });
});
