// The route of docs/features/pick-from-list.md, over the real sign-in, check,
// queries and database: criteria 3 and 6, and the edge case "Logs".
import { beforeEach, describe, expect, it, vi } from "vitest";
import { namesAnswer } from "@/lib/contracts/nameList";
import { getDb } from "@/lib/db/getDb";
import { findNames } from "@/lib/db/names";
import { enterAll } from "@/testing/draftPage.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  logged,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { addNames, withoutTable } from "@/testing/names.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import * as route from "./route";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries, counted.
vi.mock("@/lib/db/names", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/names")>();
  return { ...actual, findNames: vi.fn(actual.findNames) };
});

async function ask(browser: Browser) {
  switchTo(browser);
  const response = await route.GET();
  const text = await response.text();
  return {
    status: response.status,
    cache: response.headers.get("Cache-Control"),
    text,
    body: JSON.parse(text) as unknown,
  };
}

const answered = async (browser: Browser) => {
  const { status, cache, body } = await ask(browser);
  return [status, cache, body];
};

/** The console is spied on, so these are the lines as written. */
const lines = () =>
  (["log", "info", "warn", "error", "debug"] as const)
    .flatMap((level) => vi.mocked(console[level]).mock.calls)
    .map(([line]) => JSON.parse(String(line)));
const UNAVAILABLE = [503, "no-store", { error: "UNAVAILABLE" }];
const NOT_SIGNED_IN = [401, "no-store", { error: "NOT_SIGNED_IN" }];

describe.skipIf(!testDatabaseUrl)("pick-from-list: GET /api/names", () => {
  useTestDatabase();
  setUpSignInWorld();
  let browsers: Browser[];
  beforeEach(async () => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    browsers = await enterAll();
    vi.mocked(findNames).mockClear();
    forgetLogs();
  });

  const forgetLogs = () => {
    logged.length = 0;
    for (const level of ["info", "warn", "error"] as const) {
      vi.mocked(console[level]).mockClear();
    }
  };

  /** Added out of order, so that the order shown is the route's. */
  async function registered() {
    await addNames(browsers[0], "Zélia Exemplo");
    await addNames(browsers[0], "Pelé");
    await addNames(browsers[0], "Elis Regina");
    vi.mocked(findNames).mockClear();
    forgetLogs();
  }

  it("criterion 3: answers each of the four 200 with the names in the order of /names, logging nothing", async () => {
    await registered();
    const names = ["Elis Regina", "Pelé", "Zélia Exemplo"];
    for (const browser of browsers) {
      expect(await answered(browser)).toStrictEqual([
        200,
        "no-store",
        { names },
      ]);
    }
    expect(namesAnswer.parse({ names })).toStrictEqual({ names });
    expect(logged).toEqual([]);
  });

  it("criterion 3: answers 200 with an empty list when nothing is registered", async () => {
    expect(await answered(browsers[0])).toStrictEqual([
      200,
      "no-store",
      { names: [] },
    ]);
  });

  it("criterion 6: sends no email, record id or normalized name", async () => {
    await registered();
    const rows = [
      ...(await getDb().user.findMany()),
      ...(await getDb().famousName.findMany()),
    ];
    expect(rows).toHaveLength(7);
    const { text } = await ask(browsers[0]);
    expect(text).toContain("Zélia Exemplo");
    for (const hidden of ["@", "normalized", "zelia exemplo"]) {
      expect(text).not.toContain(hidden);
    }
    for (const { id } of rows) expect(text).not.toContain(id);
  });

  it.each<[string, () => Browser]>([
    ["someone not signed in", () => new Map()],
    [
      "a friend removed from the list",
      () => {
        vi.stubEnv(
          "ALLOWED_EMAILS",
          LIST.replace(FRIENDS[1], "eva@example.com"),
        );
        return browsers[1];
      },
    ],
  ])(
    "criterion 3: answers %s 401, with no query for names and no log",
    async (_, who) => {
      await registered();
      expect(await answered(who())).toStrictEqual(NOT_SIGNED_IN);
      expect(findNames).not.toHaveBeenCalled();
      expect(logged).toEqual([]);
    },
  );

  it("criterion 3: answers 503 when the friend's record cannot be read, logging friend_record_failed once", async () => {
    await registered();
    const answer = await withoutTable("users", () => answered(browsers[0]));
    expect(answer).toStrictEqual(UNAVAILABLE);
    expect(findNames).not.toHaveBeenCalled();
    expect(lines()).toStrictEqual([
      {
        level: "error",
        event: "friend_record_failed",
        code: expect.any(String),
      },
    ]);
  });

  it("criterion 3: answers 503 when the names cannot be read, logging names_read_failed once", async () => {
    await registered();
    const answer = await withoutTable("famous_names", () =>
      answered(browsers[0]),
    );
    expect(answer).toStrictEqual(UNAVAILABLE);
    expect(lines()).toStrictEqual([
      { level: "error", event: "names_read_failed", code: "P2021" },
    ]);
  });

  it("is offered for GET alone, and made anew for each request", () => {
    expect(Object.keys(route).sort()).toEqual(["GET", "dynamic"]);
    expect(route.dynamic).toBe("force-dynamic");
    // A query string cannot be read by a handler that takes no request.
    expect(route.GET).toHaveLength(0);
  });
});
