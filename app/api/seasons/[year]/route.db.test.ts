// Criteria 1 and 5 of docs/features/live-draft-room.md over the real sign-in,
// route, actions and database.
import { isValidElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { findSeasons } from "@/lib/db/seasons";
import { seasonAnswer } from "@/lib/contracts/seasonState";
import { draftPage } from "@/testing/draftBoard.harness";
import { NAMES, confirm } from "@/testing/draftPage.harness";
import {
  draftOf2027,
  pick,
  picks,
  type Friends,
} from "@/testing/draftPick.harness";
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
import { correct } from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { GET } from "./route";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries, counted.
vi.mock("@/lib/db/seasons", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/seasons")>();
  return { ...actual, findSeasons: vi.fn(actual.findSeasons) };
});

// Its normalized form, "zelia duncan", differs from it.
const FIRST = "Zélia Duncan";

async function ask(browser: Browser, year = "2027") {
  switchTo(browser);
  const response = await GET(new Request("https://x.test"), {
    params: Promise.resolve({ year }),
  });
  const text = await response.text();
  return {
    status: response.status,
    cache: response.headers.get("Cache-Control"),
    text,
    body: JSON.parse(text),
  };
}

const WRITERS = ["log", "info", "warn", "error", "debug"] as const;
const writers = () => WRITERS.map((level) => vi.mocked(console[level]));
/** Every line written since the last `forgetLogs`, as it was written. */
const lines = () =>
  writers().flatMap((write) => write.mock.calls.map(([line]) => String(line)));
function forgetLogs() {
  writers().forEach((write) => write.mockClear());
}

const board = async (browser: Browser) => (await ask(browser)).body.board;

/** What the page hands the live part, taken from the tree it builds. */
function pageBoard(node: ReactNode): unknown {
  if (
    !isValidElement<{ page?: { board: unknown }; children?: ReactNode }>(node)
  )
    return undefined;
  if (node.props.page) return node.props.page.board;
  return [node.props.children].flat().map(pageBoard).find(Boolean);
}

describe.skipIf(!testDatabaseUrl)("live-draft-room: the real route", () => {
  useTestDatabase();
  setUpSignInWorld();
  let friends: Friends;
  let draft: Awaited<ReturnType<typeof draftOf2027>>["draft"];
  beforeEach(async () => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    ({ friends, draft } = await draftOf2027());
    vi.mocked(findSeasons).mockClear();
    forgetLogs();
  });

  it("criterion 5: gives each of the four friends what the page gives the board", async () => {
    await picks(friends, draft, [FIRST]);
    for (const [index, name] of ["Caio", "Ana", "Duda", "Bia"].entries()) {
      const sent = await board(friends[name]);
      const tree = await draftPage(friends[name], "2027");
      expect(sent).toStrictEqual(pageBoard(tree));
      expect(sent.ownPosition).toBe(index + 1);
      expect(sent.onTurn).toBe(name === "Ana");
    }
    expect(Object.keys(friends).sort()).toEqual(NAMES);
  });

  it("criterion 5: answers with the contract, and no email, record id or normalized name", async () => {
    await picks(friends, draft, [FIRST]);
    forgetLogs();
    const db = getDb();
    const ids = [
      ...(await db.user.findMany()),
      ...(await db.season.findMany()),
      ...(await db.seasonPlayer.findMany()),
      ...(await db.pick.findMany()),
    ].map((row) => row.id);
    expect(ids).toHaveLength(10);
    for (const browser of Object.values(friends)) {
      const { status, cache, text, body } = await ask(browser);
      expect([status, cache]).toEqual([200, "no-store"]);
      expect(seasonAnswer.parse(body)).toStrictEqual(body);
      expect(text).toContain(FIRST);
      for (const hidden of ["@", "normalized", "zelia duncan", ...ids]) {
        expect(text).not.toContain(hidden);
      }
    }
    expect(lines()).toEqual([]);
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
        return friends.Bia;
      },
    ],
  ])("criterion 5: answers %s the same 401 for any year", async (_, who) => {
    const browser = who();
    for (const year of ["2027", "2028", "abc"]) {
      const { status, cache, body } = await ask(browser, year);
      expect([status, cache, body]).toEqual([
        401,
        "no-store",
        { error: "NOT_SIGNED_IN" },
      ]);
    }
    expect(findSeasons).not.toHaveBeenCalled();
  });

  it("criterion 5: logs friend_record_failed once, with no address, when the record cannot be read", async () => {
    // The session is read; only the write of the friend's record fails.
    const save = await import("@/lib/db/saveFriendSignIn");
    const failing = vi
      .spyOn(save, "saveFriendSignIn")
      .mockRejectedValueOnce(
        Object.assign(new Error("ana@example.com"), { code: "ECONNREFUSED" }),
      );
    const { status, body } = await ask(friends.Ana);
    expect([status, body]).toEqual([503, { error: "UNAVAILABLE" }]);
    expect(lines().map((line) => JSON.parse(line))).toEqual([
      { level: "error", event: "friend_record_failed", code: "ECONNREFUSED" },
    ]);
    expect(findSeasons).not.toHaveBeenCalled();
    failing.mockRestore();
  });

  it("criterion 1: answers with a pick, and with its correction, once saved", async () => {
    const ana = friends.Ana;
    expect(await pick(friends.Caio, draft, 1, "Pele")).toEqual({
      problem: null,
    });
    expect(await board(ana)).toMatchObject({ picks: ["Pele"], onTurn: true });
    await correct(friends.Caio, draft, 1, "Pele", "Pelé");
    expect(await board(ana)).toMatchObject({ picks: ["Pelé"] });
  });

  it("criterion 1: answers with an undo, and with a new draw, once saved", async () => {
    const ana = friends.Ana;
    await undo(ana, draft);
    expect((await ask(ana)).body).toEqual({ board: null });
    vi.setSystemTime(new Date("2027-06-15T12:05:00Z"));
    await confirm(ana, 2027);
    const shown = await shownDraft(ana);
    expect(await board(ana)).toMatchObject({
      startedAt: shown.startedAt,
      picks: [],
    });
    expect(shown.startedAt).not.toBe(draft.startedAt);
  });

  it("criterion 5: gives the next friend on the same browser their own place and turn", async () => {
    await picks(friends, draft, [FIRST]);
    const shared = new Map(friends.Caio);
    expect(await board(shared)).toMatchObject({
      ownPosition: 1,
      onTurn: false,
    });
    expect(await board(friends.Ana)).toMatchObject({
      ownPosition: 2,
      onTurn: true,
    });
  });
});
