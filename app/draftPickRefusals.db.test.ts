// Criterion 4 of docs/features/draft-picks.md: what is refused, in the order
// of the Brief's "The request", saving nothing. The real sign-in, check, page,
// action and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { savePick } from "@/lib/db/picks";
import type { DraftId } from "@/lib/draft/draftState";
import { openBoard } from "@/testing/draftBoard.harness";
import { enter } from "@/testing/draftPage.harness";
import {
  addDraft,
  draftOf2027,
  formOf,
  pick,
  pickForm,
  pickLogs,
  picks,
  readTurns,
  storedPicks,
  type Friends,
} from "@/testing/draftPick.harness";
import { shownDraft, undo } from "@/testing/draftUndo.harness";
import { useBrowser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
  visit,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { pickAction } from "./draftActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: wrapped so that a test can act before a save.
vi.mock("@/lib/db/picks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/picks")>();
  return { ...actual, savePick: vi.fn(actual.savePick) };
});
const { savePick: save } =
  await vi.importActual<typeof import("@/lib/db/picks")>("@/lib/db/picks");

const [, BIA] = FRIENDS;
const SAVED = { problem: null };
const FAILED = { problem: "failed" };
const UNDONE = { problem: "undone" };
const OVER = { problem: "turn_over" };
const JUNE_2027 = new Date("2027-06-15T12:00:00Z");
const PAGE = "/seasons/2027/draft";

describe.skipIf(!testDatabaseUrl)("draft-picks criterion 4: refusals", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(JUNE_2027);
    vi.mocked(savePick).mockReset().mockImplementation(save);
    vi.mocked(revalidatePath).mockClear();
  });

  /** The draft of 2027 with its first pick, Caio's, and the log emptied. */
  async function started() {
    const world = await draftOf2027();
    await picks(world.friends, world.draft, ["Pelé"]);
    vi.mocked(revalidatePath).mockClear();
    vi.mocked(console.info).mockClear();
    return world;
  }

  const idOf = async (name: string) =>
    (
      await getDb().user.findUniqueOrThrow({
        where: { email: `${name.toLowerCase()}@example.com` },
      })
    ).id;

  const refused = async (name: string, reason: string) => [
    {
      level: "warn",
      event: "draft_pick_refused",
      userId: await idOf(name),
      reason,
    },
  ];

  async function expectOnlyFirst() {
    expect(await storedPicks()).toStrictEqual([
      { number: 1, name: "Pelé", by: "Caio" },
    ]);
  }

  describe("step 1: not signed in, or no longer listed", () => {
    it("answers null to someone not signed in, who is sent to `/`", async () => {
      const { draft } = await started();
      expect(await pick(new Map(), draft, 2, "Elis")).toStrictEqual(SAVED);
      await expectOnlyFirst();
      expect(revalidatePath).toHaveBeenCalledWith("/");
      expect(pickLogs()).toEqual([]);
      expect(await visit()).toContain("Entrar com o Google");
    });

    it("answers null to the friend on turn removed from the list, even with a malformed form", async () => {
      const { friends } = await started();
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace("ana@", "eva@"));
      useBrowser(friends.Ana);
      expect(await pickAction(new FormData())).toStrictEqual(SAVED);
      await expectOnlyFirst();
      expect(pickLogs()).toEqual([]);
    });
  });

  describe("step 2: a malformed request", () => {
    type Fields = Parameters<typeof formOf>[0];
    const file = new Blob(["2"]);
    const without = (good: Record<string, string>, field: string) =>
      Object.fromEntries(Object.entries(good).filter(([key]) => key !== field));
    // Each changes one field of Ana's good request for turn 2.
    it.each<[string, (good: Record<string, string>) => Fields]>([
      ["no year", (g) => without(g, "year")],
      ["no startedAt", (g) => without(g, "startedAt")],
      ["no number", (g) => without(g, "number")],
      ["no name", (g) => without(g, "name")],
      ["a repeated year", (g) => ({ ...g, year: [g.year, g.year] })],
      [
        "a repeated startedAt",
        (g) => ({ ...g, startedAt: [g.startedAt, g.startedAt] }),
      ],
      ["a repeated number", (g) => ({ ...g, number: ["2", "2"] })],
      ["a repeated name", (g) => ({ ...g, name: ["Elis", "Gal"] })],
      ["a year that is a file", (g) => ({ ...g, year: file })],
      ["a startedAt that is a file", (g) => ({ ...g, startedAt: file })],
      ["a number that is a file", (g) => ({ ...g, number: file })],
      ["a name that is a file", (g) => ({ ...g, name: file })],
      ["a year before 2000", (g) => ({ ...g, year: "1999" })],
      ["a year after 2100", (g) => ({ ...g, year: "2101" })],
      ["a year of five digits", (g) => ({ ...g, year: "02027" })],
      ["a year with a decimal", (g) => ({ ...g, year: "2027.0" })],
      ["turn 0", (g) => ({ ...g, number: "0" })],
      ["turn 21", (g) => ({ ...g, number: "21" })],
      ["a signed turn", (g) => ({ ...g, number: "+2" })],
      ["a decimal turn", (g) => ({ ...g, number: "2.0" })],
      ["a padded turn", (g) => ({ ...g, number: " 2" })],
      ["a turn in words", (g) => ({ ...g, number: "two" })],
      ["an empty turn", (g) => ({ ...g, number: "" })],
      ["only a date", (g) => ({ ...g, startedAt: "2027-06-15" })],
      [
        "a moment without milliseconds",
        (g) => ({ ...g, startedAt: "2027-06-15T12:00:00Z" }),
      ],
      ["an empty name", (g) => ({ ...g, name: "" })],
      ["a name of punctuation only", (g) => ({ ...g, name: "..." })],
      ["a name of unseen characters", (g) => ({ ...g, name: "\u200b \u0007" })],
      ["a name of 81 characters", (g) => ({ ...g, name: "a".repeat(81) })],
    ])("answers failed to %s", async (_, change) => {
      const { friends, draft } = await started();
      const good = {
        year: "2027",
        startedAt: draft.startedAt,
        number: "2",
        name: "Elis",
      };
      useBrowser(friends.Ana);
      expect(await pickAction(formOf(change(good)))).toStrictEqual(FAILED);
      await expectOnlyFirst();
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(pickLogs()).toStrictEqual(await refused("Ana", "bad_request"));
    });

    it.each([null, undefined, "2027", { year: "2027" }, new URLSearchParams()])(
      "answers failed to %j, which is not a form",
      async (sent) => {
        const { friends } = await started();
        useBrowser(friends.Ana);
        expect(await pickAction(sent as never)).toStrictEqual(FAILED);
        await expectOnlyFirst();
        expect(pickLogs()).toStrictEqual(await refused("Ana", "bad_request"));
      },
    );

    it("comes before the draft is looked for, and logs none of the text sent", async () => {
      const { friends } = await started();
      const text = "segredo@example.com ".repeat(9);
      const gone = { year: 2030, startedAt: "2027-01-01T00:00:00.000Z" };
      expect(await pick(friends.Ana, gone, 2, text)).toStrictEqual(FAILED);
      expect(JSON.stringify(pickLogs())).not.toContain("segredo");
      expect(pickLogs()).toHaveLength(1);
    });
  });

  describe("step 3: that draft is gone", () => {
    it.each<[string, (draft: DraftId) => DraftId]>([
      ["a year with no draft", (d) => ({ ...d, year: 2030 })],
      [
        "another startedAt",
        (d) => ({
          ...d,
          startedAt: new Date(Date.parse(d.startedAt) + 1).toISOString(),
        }),
      ],
    ])("answers undone to %s, logging nothing", async (_, change) => {
      const { friends, draft } = await started();
      const asked = change(draft);
      expect(await pick(friends.Ana, asked, 2, "Elis")).toStrictEqual(UNDONE);
      await expectOnlyFirst();
      expect(revalidatePath).toHaveBeenCalledWith(
        `/seasons/${asked.year}/draft`,
      );
      expect(pickLogs()).toEqual([]);
    });

    it("answers undone to a page older than an undo and a new start, leaving the new draft without picks", async () => {
      const { friends, draft: old } = await draftOf2027();
      const shown = await shownDraft(friends.Ana);
      expect(await undo(friends.Ana, shown)).toStrictEqual(SAVED);
      vi.setSystemTime(Date.now() + 60_000);
      const fresh = await addDraft(2027);
      expect(await pick(friends.Caio, old, 1, "Pelé")).toStrictEqual(UNDONE);
      expect(await storedPicks()).toEqual([]);
      expect(fresh.startedAt).not.toBe(old.startedAt);
    });

    it("saves in the very draft it read: undone when another replaces it before the save", async () => {
      const { friends, draft } = await draftOf2027();
      vi.mocked(savePick).mockImplementationOnce(async (asked) => {
        await getDb().season.deleteMany();
        vi.setSystemTime(Date.now() + 60_000);
        await addDraft(2027);
        return save(asked);
      });
      expect(await pick(friends.Caio, draft, 1, "Pelé")).toStrictEqual(UNDONE);
      expect(await storedPicks()).toEqual([]);
      expect(pickLogs()).toEqual([]);
    });
  });

  describe("step 4: not one of the four", () => {
    it.each([2, 1])(
      "answers failed to a friend who replaced another after the draw, asking for turn %i",
      async (number) => {
        const { draft } = await started();
        vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
        const eva = await enter("Eva", { email: "eva@example.com" });
        expect(await pick(eva, draft, number, "Elis")).toStrictEqual(FAILED);
        await expectOnlyFirst();
        expect(pickLogs()).toStrictEqual(await refused("Eva", "not_a_player"));
      },
    );
  });

  describe("step 5: the turn has a pick", () => {
    it("answers null to a retry with the same name, saving once and logging nothing", async () => {
      const { friends, draft } = await started();
      expect(await pick(friends.Caio, draft, 1, "  Pelé ")).toStrictEqual(
        SAVED,
      );
      await expectOnlyFirst();
      expect(pickLogs()).toEqual([]);
    });

    it.each([
      ["another name from its owner", "Caio", "Elis"],
      ["the same name in other letters from its owner", "Caio", "PELÉ"],
      ["the same name from another friend", "Ana", "Pelé"],
    ])("answers turn_over to %s", async (_, friend, name) => {
      const { friends, draft } = await started();
      expect(await pick(friends[friend], draft, 1, name)).toStrictEqual(OVER);
      await expectOnlyFirst();
      expect(revalidatePath).toHaveBeenCalledWith(PAGE);
      expect(pickLogs()).toEqual([]);
    });
  });

  describe("step 6: not the next turn", () => {
    it.each([3, 20])("answers turn_over to turn %i", async (number) => {
      const { friends, draft } = await started();
      // Ana is on turn 2, so this also comes before whose turn it is.
      expect(await pick(friends.Duda, draft, number, "Elis")).toStrictEqual(
        OVER,
      );
      await expectOnlyFirst();
      expect(pickLogs()).toEqual([]);
    });
  });

  describe("step 7: another friend's turn", () => {
    it.each<[string, string, number]>([
      ["Ana sending Caio's turn", "Ana", 1],
      ["Caio sending Ana's turn", "Caio", 2],
    ])("answers failed to %s", async (_, friend, number) => {
      const world = await draftOf2027();
      const { friends, draft }: { friends: Friends; draft: DraftId } = world;
      if (number === 2) await picks(friends, draft, ["Pelé"]);
      expect(await pick(friends[friend], draft, number, "Elis")).toStrictEqual(
        FAILED,
      );
      expect(await storedPicks()).toHaveLength(number - 1);
      expect(pickLogs().filter((l) => l.level === "warn")).toStrictEqual(
        await refused(friend, "not_on_turn"),
      );
    });

    it("comes before the name: a taken name from the wrong friend is failed", async () => {
      const { friends, draft } = await started();
      expect(await pick(friends.Duda, draft, 2, "Pelé")).toStrictEqual(FAILED);
      await expectOnlyFirst();
    });

    it("refuses a pick sent after another friend signed in on the same browser", async () => {
      const { friends } = await started();
      const board = await openBoard(friends.Ana, "2027");
      expect(readTurns(board).button).toBe(true);
      // Ana's page is still open; the browser's cookies are now Duda's.
      useBrowser(friends.Duda);
      const [season] = await getDb().season.findMany();
      const draft = { year: 2027, startedAt: season.createdAt.toISOString() };
      expect(await pickAction(pickForm(draft, 2, "Elis"))).toStrictEqual(
        FAILED,
      );
      await expectOnlyFirst();
    });
  });
});
