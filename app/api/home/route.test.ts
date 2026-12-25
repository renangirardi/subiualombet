// The route's table and logs of docs/features/live-home.md, with the session
// and the database as stand-ins. `route.db.test.ts` runs the real ones.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { findFriends, findSeasons } from "@/lib/db/seasons";
import * as route from "./route";

vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/seasons", () => ({
  findSeasons: vi.fn(),
  findFriends: vi.fn(),
}));

const logged: string[] = [];
const failure = Object.assign(new Error("ana@example.com"), { code: "P2021" });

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
  vi.mocked(findFriends).mockResolvedValue([]);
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

async function get() {
  const response = await route.GET();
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

const noDraftQuery = () => {
  expect(findSeasons).not.toHaveBeenCalled();
  expect(findFriends).not.toHaveBeenCalled();
};

describe("live-home criterion 5: the route", () => {
  it("answers who is not signed in 401, with no query for a draft and no log", async () => {
    vi.mocked(getSignedInFriend).mockResolvedValue(null);
    expect(await get()).toEqual(answer(401, { error: "NOT_SIGNED_IN" }));
    noDraftQuery();
    expect(logged).toEqual([]);
  });

  it("answers 503 when the friend's record cannot be read, with no query for a draft", async () => {
    vi.mocked(getSignedInFriend).mockRejectedValue(
      new FriendRecordUnavailableError(),
    );
    expect(await get()).toEqual(answer(503, { error: "UNAVAILABLE" }));
    noDraftQuery();
  });

  it.each([
    ["the seasons", findSeasons],
    ["the friends", findFriends],
  ])(
    "answers 503 when %s cannot be read, logging draft_read_failed once with the code only",
    async (_, query) => {
      vi.mocked(query).mockRejectedValue(failure);
      expect(await get()).toEqual(answer(503, { error: "UNAVAILABLE" }));
      expect(logged.map((line) => JSON.parse(line))).toEqual([
        { level: "error", event: "draft_read_failed", code: "P2021" },
      ]);
    },
  );

  it("answers 200 with the draft and nothing else, and logs nothing", async () => {
    expect(await get()).toEqual(
      answer(200, {
        draft: {
          order: null,
          start: { kind: "waiting", names: [], missing: 4 },
        },
      }),
    );
    expect(logged).toEqual([]);
  });

  it("offers GET alone, takes nothing from the request and is never prerendered", () => {
    expect(Object.keys(route).sort()).toEqual(["GET", "dynamic"]);
    expect(route.GET).toHaveLength(0);
    expect(route.dynamic).toBe("force-dynamic");
  });
});
