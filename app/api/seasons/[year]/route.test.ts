// The route's table and logs of docs/features/live-draft-room.md, with the
// session and the database as stand-ins. `route.db.test.ts` runs the real ones.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { findSeasons } from "@/lib/db/seasons";
import * as route from "./route";

vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/seasons", () => ({ findSeasons: vi.fn() }));

const logged: string[] = [];

beforeEach(() => {
  logged.length = 0;
  vi.stubEnv("ALLOWED_EMAILS", "");
  vi.mocked(getSignedInFriend).mockResolvedValue({
    id: "user-1",
    email: "ana@example.com",
    name: "Ana",
    imageUrl: null,
    listPosition: 0,
  });
  vi.mocked(findSeasons).mockResolvedValue([]);
  for (const level of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, level).mockImplementation((line: string) => {
      logged.push(line);
    });
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

async function get(year: string, query = "") {
  const request = new Request(`https://x.test/api/seasons/${year}${query}`);
  const response = await route.GET(request, {
    params: Promise.resolve({ year }),
  });
  return {
    status: response.status,
    cache: response.headers.get("Cache-Control"),
    cors: response.headers.get("Access-Control-Allow-Origin"),
    body: await response.json(),
  };
}

const answer = (status: number, body: unknown) => ({
  status,
  cache: "no-store",
  cors: null,
  body,
});

describe("live-draft-room criterion 5: the route", () => {
  it.each(["2027", "2028", "abc"])(
    "answers a stranger 401 for %s, with no query for a draft and no log",
    async (year) => {
      vi.mocked(getSignedInFriend).mockResolvedValue(null);
      expect(await get(year)).toEqual(answer(401, { error: "NOT_SIGNED_IN" }));
      expect(findSeasons).not.toHaveBeenCalled();
      expect(logged).toEqual([]);
    },
  );

  it.each(["2027", "abc"])(
    "answers 503 for %s when the friend's record cannot be read, with no query",
    async (year) => {
      vi.mocked(getSignedInFriend).mockRejectedValue(
        new FriendRecordUnavailableError(),
      );
      expect(await get(year)).toEqual(answer(503, { error: "UNAVAILABLE" }));
      expect(findSeasons).not.toHaveBeenCalled();
    },
  );

  it.each(["abc", "1999", "2101", "02027", "2027.0", "-2027", "", " 2027"])(
    "answers 404 for the year %j, with no query for a draft and no log",
    async (year) => {
      expect(await get(year)).toEqual(answer(404, { error: "NO_SUCH_YEAR" }));
      expect(findSeasons).not.toHaveBeenCalled();
      expect(logged).toEqual([]);
    },
  );

  it.each(["2000", "2100"])("takes the year %s", async (year) => {
    expect(await get(year)).toEqual(answer(200, { board: null }));
    expect(findSeasons).toHaveBeenCalledWith([Number(year)]);
  });

  it("answers 503 and logs draft_read_failed once, with the code only", async () => {
    vi.mocked(findSeasons).mockRejectedValue(
      Object.assign(new Error("ana@example.com"), { code: "P2021" }),
    );
    expect(await get("2027")).toEqual(answer(503, { error: "UNAVAILABLE" }));
    expect(logged.map((line) => JSON.parse(line))).toEqual([
      { level: "error", event: "draft_read_failed", code: "P2021" },
    ]);
  });

  it("answers 200 with a null board for a year with no draft, ignoring a query string", async () => {
    expect(await get("2027", "?year=2028")).toEqual(
      answer(200, { board: null }),
    );
    expect(findSeasons).toHaveBeenCalledWith([2027]);
    expect(logged).toEqual([]);
  });

  it("offers GET alone and is never prerendered", () => {
    expect(Object.keys(route).sort()).toEqual(["GET", "dynamic"]);
    expect(route.dynamic).toBe("force-dynamic");
  });
});
