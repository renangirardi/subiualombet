// The edge case "Logs" and the end of the sequence of
// docs/features/death-record.md, when the database fails or another request
// comes first: what each request answers and logs. The database is a stand-in.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { deleteDeath, findDeathSeason, saveDeath } from "@/lib/db/deaths";
import { recordDeathAction, removeDeathAction } from "./deathActions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/deaths", () => ({
  findDeathSeason: vi.fn(),
  saveDeath: vi.fn(),
  deleteDeath: vi.fn(),
}));

type Season = NonNullable<Awaited<ReturnType<typeof findDeathSeason>>>;

const STARTED = "2027-06-01T12:00:00.000Z";
const season = (died: string | null = null, picks = 20): Season => ({
  createdAt: new Date(STARTED),
  picks: [{ death: died ? { diedOn: new Date(died) } : null }],
  _count: { picks },
});

const failing = (code: string) =>
  Object.assign(new Error("ana@example.com: Elis"), { code });
const logged: string[] = [];
const lines = () => logged.map((line) => JSON.parse(line));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-07-28T15:00:00Z"));
  logged.length = 0;
  vi.mocked(getSignedInFriend).mockResolvedValue({
    id: "user-1",
    email: "ana@example.com",
    name: "Ana",
    imageUrl: null,
    listPosition: 0,
  });
  vi.mocked(saveDeath).mockResolvedValue("season-1");
  vi.mocked(deleteDeath).mockResolvedValue("season-1");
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

function form(date = "2027-07-28"): FormData {
  const data = new FormData();
  data.set("year", "2027");
  data.set("startedAt", STARTED);
  data.set("number", "2");
  data.set("date", date);
  return data;
}

const failure = (action: string, code?: string) => [
  {
    level: "error",
    event: "death_failed",
    action,
    ...(code && { code }),
    userId: "user-1",
    year: 2027,
  },
];

const RECORD = {
  action: "record",
  call: recordDeathAction,
  write: saveDeath,
  before: null,
} as const;
const UNDO = {
  action: "undo",
  call: removeDeathAction,
  write: deleteDeath,
  before: "2027-07-28",
} as const;

describe.each([RECORD, UNDO])(
  "death-record: to $action, when the database fails",
  ({ action, call, write, before }) => {
    beforeEach(() => {
      vi.mocked(findDeathSeason).mockResolvedValue(season(before));
    });

    it("writes the death of that turn, in the draft it read", async () => {
      expect(await call(form())).toStrictEqual({ problem: null });
      expect(write).toHaveBeenCalledWith({
        year: 2027,
        createdAt: new Date(STARTED),
        number: 2,
        date: "2027-07-28",
        ...(action === "record" && { userId: "user-1" }),
      });
    });

    it.each([
      ["the draft cannot be read", () => vi.mocked(findDeathSeason)],
      ["the write fails", () => vi.mocked(write)],
    ])("answers failed and keeps the page when %s", async (_, query) => {
      query().mockRejectedValue(failing("ECONNREFUSED"));
      expect(await call(form())).toStrictEqual({ problem: "failed" });
      // Revalidating would replace the message with the unavailable page.
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(lines()).toStrictEqual(failure(action, "ECONNREFUSED"));
    });

    it("logs the write's own error when the second look fails too", async () => {
      vi.mocked(write).mockRejectedValue(failing("P2003"));
      vi.mocked(findDeathSeason)
        .mockResolvedValueOnce(season(before))
        .mockRejectedValueOnce(failing("ECONNREFUSED"));
      expect(await call(form())).toStrictEqual({ problem: "failed" });
      expect(lines()).toStrictEqual(failure(action, "P2003"));
    });

    it.each([
      ["is refused", () => vi.mocked(write).mockRejectedValue(failing("X"))],
      ["changes no row", () => vi.mocked(write).mockResolvedValue(null)],
    ])(
      "answers failed, writing once, when the write %s and would be tried again",
      async (_, arrange) => {
        arrange();
        expect(await call(form())).toStrictEqual({ problem: "failed" });
        expect(write).toHaveBeenCalledTimes(1);
        expect(revalidatePath).not.toHaveBeenCalled();
        expect(lines()).toMatchObject([{ event: "death_failed", action }]);
        expect(logged.join()).not.toContain("Elis");
      },
    );

    it("logs no friend when the friend cannot be read", async () => {
      vi.mocked(getSignedInFriend).mockRejectedValue(new Error("down"));
      expect(await call(form())).toStrictEqual({ problem: "failed" });
      expect(write).not.toHaveBeenCalled();
      expect(lines()).toStrictEqual([
        { level: "error", event: "death_failed", action, year: 2027 },
      ]);
    });

    it("logs neither friend nor year when neither is known", async () => {
      vi.mocked(getSignedInFriend).mockRejectedValue(new Error("down"));
      expect(await call(new FormData())).toStrictEqual({ problem: "failed" });
      expect(lines()).toStrictEqual([
        { level: "error", event: "death_failed", action },
      ]);
    });
  },
);

describe("death-record: a write that another request came before", () => {
  it.each([
    ["record", "the same date is stored", season("2027-07-28"), null],
    [
      "record",
      "another date is stored",
      season("2027-07-27"),
      "already_recorded",
    ],
    ["record", "the draft is gone", null, "undone"],
    ["undo", "the death is gone", season(), null],
    ["undo", "another date is stored", season("2027-07-27"), "changed"],
    ["undo", "the draft is gone", null, "undone"],
  ])(
    "answers to %s from what is stored when %s",
    async (action, _, found, problem) => {
      const { call, write, before } = action === "record" ? RECORD : UNDO;
      vi.mocked(write).mockRejectedValue(failing("P2002"));
      vi.mocked(findDeathSeason)
        .mockResolvedValueOnce(season(before))
        .mockResolvedValueOnce(found);
      expect(await call(form())).toStrictEqual({ problem });
      expect(write).toHaveBeenCalledTimes(1);
      expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027");
      expect(lines()).toEqual([]);
    },
  );
});
