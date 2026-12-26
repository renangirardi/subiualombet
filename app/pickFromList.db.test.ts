// Criteria 2 and 6 of docs/features/pick-from-list.md, "The server", over the
// real sign-in, action and database. A pick here is sent to the action as it is,
// with no name registered on the way.
import { isValidElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findName } from "@/lib/db/names";
import { pickAction } from "@/app/draftActions";
import { addNamesAction } from "@/app/nameActions";
import DraftPage from "@/app/seasons/[year]/draft/page";
import type { DraftId } from "@/lib/draft/draftState";
import { load } from "@/testing/draftPage.harness";
import {
  draftOf2027,
  pickForm,
  pickLogs,
  storedPicks,
  type Friends,
} from "@/testing/draftPick.harness";
import { openBoard } from "@/testing/draftBoard.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";
import { logged, setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { addNames, storedNames, withoutTable } from "@/testing/names.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { getDb } from "@/lib/db/getDb";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries, counted.
vi.mock("@/lib/db/names", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/names")>();
  return { ...actual, findName: vi.fn(actual.findName) };
});

/** The first prop of this name in the tree a page builds. */
function findProp(node: ReactNode, key: string): unknown {
  if (!isValidElement<Record<string, unknown>>(node)) return undefined;
  if (key in node.props) return node.props[key];
  return [node.props.children as ReactNode]
    .flat()
    .map((child) => findProp(child, key))
    .find(Boolean);
}

const SAVED = { problem: null };
const NOT_REGISTERED = { problem: "not_registered" };
const FAILED = { problem: "failed" };

describe.skipIf(!testDatabaseUrl)("pick-from-list criterion 2", () => {
  useTestDatabase();
  setUpSignInWorld();
  let friends: Friends;
  let draft: DraftId;
  beforeEach(async () => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    ({ friends, draft } = await draftOf2027());
    await addNames(friends.Ana, "Pelé\nElis Regina\nNara");
    vi.mocked(findName).mockClear();
    logged.length = 0;
  });

  function send(browser: Browser, number: number, name: string) {
    switchTo(browser);
    return pickAction(pickForm(draft, number, name));
  }

  const removeName = (normalizedName: string) =>
    getDb().famousName.delete({ where: { normalizedName } });

  it("saves the registered spelling for a name sent in other letters and spaces", async () => {
    expect(await send(friends.Caio, 1, "  PELE ")).toStrictEqual(SAVED);
    expect(await storedPicks()).toStrictEqual([
      { number: 1, name: "Pelé", by: "Caio" },
    ]);
  });

  it("answers not_registered for a name not in the list, saving and logging nothing, and keeps the turn", async () => {
    expect(await send(friends.Caio, 1, "Gal")).toStrictEqual(NOT_REGISTERED);
    expect(await storedPicks()).toEqual([]);
    expect(logged).toEqual([]);
    expect(await storedNames()).not.toContain("Gal");
    expect(await send(friends.Caio, 1, "Nara")).toStrictEqual(SAVED);
  });

  it("answers not_registered for a part of a registered name", async () => {
    expect(await send(friends.Caio, 1, "Elis")).toStrictEqual(NOT_REGISTERED);
  });

  it("answers not_registered for a name deleted from the list", async () => {
    await removeName("nara");
    expect(await send(friends.Caio, 1, "Nara")).toStrictEqual(NOT_REGISTERED);
    expect(await storedPicks()).toEqual([]);
  });

  it("answers name_taken for a name picked and no longer registered", async () => {
    await send(friends.Caio, 1, "Pelé");
    await removeName("pele");
    vi.mocked(findName).mockClear();
    expect(await send(friends.Ana, 2, "PELE")).toStrictEqual({
      problem: "name_taken",
    });
    expect(findName).not.toHaveBeenCalled();
  });

  it("answers null to a retry of a saved pick, even with the name deleted since", async () => {
    await send(friends.Caio, 1, "Pelé");
    await removeName("pele");
    vi.mocked(findName).mockClear();
    expect(await send(friends.Caio, 1, "Pelé")).toStrictEqual(SAVED);
    expect(findName).not.toHaveBeenCalled();
    expect(await storedPicks()).toHaveLength(1);
  });

  // "The same `name`" in step 5 compares the text sent. Only a page from before
  // the release can send another spelling than the one saved.
  it("compares the text sent with the saved spelling on a retry", async () => {
    await send(friends.Caio, 1, "pele");
    expect(await send(friends.Caio, 1, "pele")).toStrictEqual({
      problem: "turn_over",
    });
    expect(await send(friends.Caio, 1, "Pelé")).toStrictEqual(SAVED);
  });

  it("saves the newer spelling of a name registered again, leaving saved picks as they were", async () => {
    await send(friends.Caio, 1, "Nara");
    await removeName("nara");
    await addNames(friends.Ana, "NARA");
    expect((await storedPicks())[0].name).toBe("Nara");
    expect(await openBoard(friends.Bia, "2027")).toContain("Nara");
  });

  it.each<[string, () => Promise<unknown>, unknown]>([
    ["not signed in", () => send(new Map(), 1, "Gal"), SAVED],
    ["a malformed name", () => send(friends.Caio, 1, "..."), FAILED],
    [
      "a draft that is gone",
      () => {
        draft = { ...draft, year: 2030 };
        return send(friends.Caio, 1, "Gal");
      },
      { problem: "undone" },
    ],
    [
      "a turn that is not next",
      () => send(friends.Caio, 3, "Gal"),
      { problem: "turn_over" },
    ],
    ["another friend's turn", () => send(friends.Ana, 1, "Gal"), FAILED],
  ])(
    "answers %s by the earlier step, with no query for the name",
    async (_, asked, expected) => {
      expect(await asked()).toStrictEqual(expected);
      expect(findName).not.toHaveBeenCalled();
    },
  );

  it("answers failed when the names cannot be read, saving nothing and logging draft_pick_failed with no name", async () => {
    const answer = await withoutTable("famous_names", () =>
      send(friends.Caio, 1, "Pelé"),
    );
    expect(answer).toStrictEqual(FAILED);
    expect(await storedPicks()).toEqual([]);
    expect(pickLogs()).toStrictEqual([
      {
        level: "error",
        event: "draft_pick_failed",
        code: "P2021",
        userId: expect.any(String),
        year: 2027,
      },
    ]);
    const all = logged.join("\n");
    for (const text of ["Pel", "pele", "Caio", "@"]) {
      expect(all).not.toContain(text);
    }
  });

  it("criterion 6: sends for the draft page no registered name that was not picked, and makes no query for names", async () => {
    await send(friends.Caio, 1, "Pelé");
    vi.mocked(findName).mockClear();
    const html = await openBoard(friends.Ana, "2027");
    expect(html).toContain("Escolher um nome");
    for (const hidden of ["Elis Regina", "Nara", "normalized", "@"]) {
      expect(html).not.toContain(hidden);
    }
    expect(findName).not.toHaveBeenCalled();
    expect(await load(friends.Ana)).not.toContain("Elis Regina");
  });

  it("gives the draft page the action of /names to register with", async () => {
    switchTo(friends.Caio);
    const tree = await DraftPage({
      params: Promise.resolve({ year: "2027" }),
    });
    expect(findProp(tree, "namesAction")).toBe(addNamesAction);
  });
});
