// Criteria 1, 2 and 5 of docs/features/live-home.md over the real sign-in,
// route, page, actions and database.
import { isValidElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { homeAnswer } from "@/lib/contracts/homeState";
import { getDb } from "@/lib/db/getDb";
import { findFriends, findSeasons } from "@/lib/db/seasons";
import { confirm, enterAll } from "@/testing/draftPage.harness";
import { shownDraft, undo } from "@/testing/draftUndo.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { GET } from "./route";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries, counted.
vi.mock("@/lib/db/seasons", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/seasons")>();
  return {
    ...actual,
    findSeasons: vi.fn(actual.findSeasons),
    findFriends: vi.fn(actual.findFriends),
  };
});

async function ask(browser: Browser) {
  switchTo(browser);
  const response = await GET();
  const text = await response.text();
  return {
    status: response.status,
    cache: response.headers.get("Cache-Control"),
    text,
    body: JSON.parse(text),
  };
}

const draft = async (browser: Browser) => (await ask(browser)).body.draft;

/** What the page hands the draft section, taken from the tree it builds. */
function findState(node: ReactNode): unknown {
  if (!isValidElement<{ state?: unknown; children?: ReactNode }>(node))
    return undefined;
  if (node.props.state) return node.props.state;
  return [node.props.children].flat().map(findState).find(Boolean);
}

async function pageDraft(browser: Browser) {
  switchTo(browser);
  return findState(await HomePage({ searchParams: Promise.resolve({}) }));
}

const WRITERS = ["log", "info", "warn", "error", "debug"] as const;
const writers = () => WRITERS.map((level) => vi.mocked(console[level]));
const lines = () =>
  writers().flatMap((write) => write.mock.calls.map(([line]) => String(line)));
const forgetLogs = () => writers().forEach((write) => write.mockClear());

async function recordIds(): Promise<string[]> {
  const db = getDb();
  return [
    ...(await db.user.findMany()),
    ...(await db.season.findMany()),
    ...(await db.seasonPlayer.findMany()),
    ...(await db.pick.findMany()),
  ].map((row) => row.id);
}

/** A first pick of the year's draft, written straight to the database. */
async function addPick(year: number) {
  const season = await getDb().season.findFirstOrThrow({
    where: { year },
    include: { players: { orderBy: { position: "asc" } } },
  });
  await getDb().pick.create({
    data: {
      seasonId: season.id,
      seasonPlayerId: season.players[0].id,
      number: 1,
      name: "Pelé",
      normalizedName: "pele",
    },
  });
}

describe.skipIf(!testDatabaseUrl)("live-home: the real route", () => {
  useTestDatabase();
  setUpSignInWorld();
  let browsers: Browser[];
  beforeEach(async () => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    browsers = await enterAll();
    vi.mocked(findSeasons).mockClear();
    vi.mocked(findFriends).mockClear();
    forgetLogs();
  });

  async function expectAsThePage() {
    const ids = await recordIds();
    for (const browser of browsers) {
      forgetLogs();
      const { status, cache, text, body } = await ask(browser);
      expect([status, cache]).toEqual([200, "no-store"]);
      expect(lines()).toEqual([]);
      expect(homeAnswer.parse(body)).toStrictEqual(body);
      expect(Object.keys(body)).toEqual(["draft"]);
      expect(body.draft).toStrictEqual(await pageDraft(browser));
      expect(text).not.toContain("@");
      for (const id of ids) expect(text).not.toContain(id);
    }
  }

  it("criterion 5: gives each of the four the page's draft with a start", async () => {
    expect(browsers).toHaveLength(4);
    expect((await draft(browsers[0])).start).toEqual({
      kind: "ready",
      years: [2027, 2028],
    });
    await expectAsThePage();
  });

  it("criterion 5: gives each of the four the page's draft with an order without and with a pick", async () => {
    await confirm(browsers[0], 2027);
    expect((await draft(browsers[0])).order).toMatchObject({ hasPicks: false });
    await expectAsThePage();
    await addPick(2027);
    expect(await draft(browsers[0])).toMatchObject({
      order: { year: 2027, hasPicks: true },
      start: null,
    });
    await expectAsThePage();
  });

  it("criterion 5: gives each of the four the page's draft with an order with picks and the other year's start", async () => {
    await confirm(browsers[0], 2028);
    await addPick(2028);
    expect(await draft(browsers[0])).toMatchObject({
      order: { year: 2028, hasPicks: true },
      start: { kind: "ready", years: [2027] },
    });
    await expectAsThePage();
  });

  it("criterion 5: gives each of the four the page's draft with someone missing", async () => {
    vi.stubEnv("ALLOWED_EMAILS", LIST.replace(FRIENDS[3], "eva@example.com"));
    browsers = browsers.slice(0, 3);
    expect((await draft(browsers[0])).start).toMatchObject({
      kind: "waiting",
      missing: 1,
    });
    await expectAsThePage();
  });

  it.each([
    ["someone not signed in", () => new Map<string, string>()],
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
    "criterion 5: answers %s 401, with no query for a draft",
    async (_, who) => {
      const { status, cache, body } = await ask(who());
      expect([status, cache, body]).toEqual([
        401,
        "no-store",
        { error: "NOT_SIGNED_IN" },
      ]);
      expect(findSeasons).not.toHaveBeenCalled();
      expect(findFriends).not.toHaveBeenCalled();
    },
  );

  it("criterion 5: logs friend_record_failed once, with the code only, when the record cannot be read", async () => {
    const save = await import("@/lib/db/saveFriendSignIn");
    const failing = vi
      .spyOn(save, "saveFriendSignIn")
      .mockRejectedValueOnce(
        Object.assign(new Error("ana@example.com"), { code: "ECONNREFUSED" }),
      );
    const { status, cache, body } = await ask(browsers[0]);
    expect([status, cache, body]).toEqual([
      503,
      "no-store",
      { error: "UNAVAILABLE" },
    ]);
    expect(lines().map((line) => JSON.parse(line))).toEqual([
      { level: "error", event: "friend_record_failed", code: "ECONNREFUSED" },
    ]);
    expect(findSeasons).not.toHaveBeenCalled();
    failing.mockRestore();
  });

  it("criterion 1: answers with a draw, an undo, a new draw and a first pick once saved", async () => {
    const [ana, bia] = browsers;
    await confirm(bia, 2027);
    const first = await shownDraft(bia);
    expect((await draft(ana)).order).toMatchObject(first);
    await undo(bia, first);
    expect(await draft(ana)).toMatchObject({
      order: null,
      start: { kind: "ready" },
    });
    vi.setSystemTime(new Date("2027-06-15T12:05:00Z"));
    await confirm(bia, 2027);
    const second = await draft(ana);
    expect(second.order.startedAt).not.toBe(first.startedAt);
    await addPick(2027);
    expect((await draft(ana)).order).toMatchObject({
      startedAt: second.order.startedAt,
      hasPicks: true,
    });
  });

  /** A session lasts 30 days, so the four sign in again near the new year. */
  async function laterOn(moment: string) {
    vi.setSystemTime(new Date(moment));
    browsers = await enterAll();
  }

  it("criterion 2: offers 2028 from 1 December, São Paulo time, beside an order with no pick", async () => {
    await laterOn("2027-11-30T12:00:00Z");
    await confirm(browsers[0], 2027);
    vi.setSystemTime(new Date("2027-12-01T02:59:59.999Z"));
    expect((await draft(browsers[0])).start).toBeNull();
    vi.setSystemTime(new Date("2027-12-01T03:00:00Z"));
    expect(await draft(browsers[0])).toMatchObject({
      order: { year: 2027 },
      start: { kind: "ready", years: [2028] },
    });
  });

  it("criterion 2: offers 2028 from 1 December to a page that was over", async () => {
    await laterOn("2027-11-30T12:00:00Z");
    await confirm(browsers[0], 2027);
    await addPick(2027);
    vi.setSystemTime(new Date("2027-12-01T03:00:00Z"));
    expect(await draft(browsers[0])).toMatchObject({
      order: { year: 2027, hasPicks: true },
      start: { kind: "ready", years: [2028] },
    });
  });

  it("no longer shows the order of a year that ended, from 1 January, São Paulo time", async () => {
    await laterOn("2027-12-31T12:00:00Z");
    await confirm(browsers[0], 2027);
    vi.setSystemTime(new Date("2028-01-01T02:59:59.999Z"));
    expect((await draft(browsers[0])).order).toMatchObject({ year: 2027 });
    vi.setSystemTime(new Date("2028-01-01T03:00:00Z"));
    expect(await draft(browsers[0])).toMatchObject({
      order: null,
      start: { kind: "ready", years: [2028, 2029] },
    });
  });
});
