// Criterion 5 of docs/features/unlisted-death.md: each case of the sequence
// changes nothing and gives its answer, for both actions; and what a database
// that refuses or fails gives. The real sign-in, check, actions and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import {
  deleteUnlistedDeath,
  findUnlistedSeason,
  saveUnlistedDeath,
} from "@/lib/db/unlistedDeaths";
import type { DraftId } from "@/lib/draft/draftState";
import { draftWithPicks } from "@/testing/captain.harness";
import { NOON, TODAY } from "@/testing/death.harness";
import { addDraft, formOf } from "@/testing/draftPick.harness";
import { useBrowser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  logged,
  setUpSignInWorld,
  visit,
} from "@/testing/googleSignIn.harness";
import {
  addUnlisted,
  recordUnlisted,
  removeUnlisted,
  storedUnlisted,
  unlistedLogs,
} from "@/testing/unlistedDeath.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import {
  recordUnlistedDeathAction,
  removeUnlistedDeathAction,
} from "./unlistedDeathActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: wrapped so that a test can act before a write, or fail one.
vi.mock("@/lib/db/unlistedDeaths", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/db/unlistedDeaths")>();
  return {
    ...actual,
    findUnlistedSeason: vi.fn(actual.findUnlistedSeason),
    saveUnlistedDeath: vi.fn(actual.saveUnlistedDeath),
    deleteUnlistedDeath: vi.fn(actual.deleteUnlistedDeath),
  };
});
const real = await vi.importActual<typeof import("@/lib/db/unlistedDeaths")>(
  "@/lib/db/unlistedDeaths",
);

const [, BIA] = FRIENDS;
const DONE = { problem: null };
const FAILED = { problem: "failed" };
const UNDONE = { problem: "undone" };
const NAME = "Tim Maia";

type Good = Record<"year" | "startedAt" | "name" | "date", string>;
type Fields = Parameters<typeof formOf>[0];
const file = new Blob(["1"]);
const without = (good: Good, field: string) =>
  Object.fromEntries(Object.entries(good).filter(([key]) => key !== field));

const MALFORMED: [string, (good: Good) => Fields][] = [
  ...(["year", "startedAt", "name", "date"] as const).flatMap(
    (field): [string, (good: Good) => Fields][] => [
      [`no ${field}`, (g) => without(g, field)],
      [`a repeated ${field}`, (g) => ({ ...g, [field]: [g[field], g[field]] })],
      [`a ${field} that is a file`, (g) => ({ ...g, [field]: file })],
    ],
  ),
  ["a year before 2000", (g) => ({ ...g, year: "1999" })],
  ["a year after 2100", (g) => ({ ...g, year: "2101" })],
  ["only a date as startedAt", (g) => ({ ...g, startedAt: "2027-07-28" })],
  ["29 February 2027", (g) => ({ ...g, date: "2027-02-29" })],
  ["a date as it is shown", (g) => ({ ...g, date: "28/07/2027" })],
  ["an empty date", (g) => ({ ...g, date: "" })],
  ["an empty name", (g) => ({ ...g, name: "" })],
  ["a name with no letter or number", (g) => ({ ...g, name: "..." })],
  ["a name of 81 characters", (g) => ({ ...g, name: "a".repeat(81) })],
];

describe.skipIf(!testDatabaseUrl)("unlisted-death: refusals", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOON);
    vi.mocked(findUnlistedSeason)
      .mockReset()
      .mockImplementation(real.findUnlistedSeason);
    vi.mocked(saveUnlistedDeath)
      .mockReset()
      .mockImplementation(real.saveUnlistedDeath);
    vi.mocked(deleteUnlistedDeath)
      .mockReset()
      .mockImplementation(real.deleteUnlistedDeath);
    vi.mocked(revalidatePath).mockClear();
  });

  const userId = async (name: string) =>
    (
      await getDb().user.findUniqueOrThrow({
        where: { email: `${name.toLowerCase()}@example.com` },
      })
    ).id;

  async function expectNoWrite() {
    expect(saveUnlistedDeath).not.toHaveBeenCalled();
    expect(deleteUnlistedDeath).not.toHaveBeenCalled();
  }

  async function replace(): Promise<DraftId> {
    const db = getDb();
    await db.pick.deleteMany();
    await db.season.deleteMany();
    vi.setSystemTime(Date.now() + 60_000);
    return addDraft(2027);
  }

  describe.each([
    ["record", recordUnlistedDeathAction, recordUnlisted],
    ["undo", removeUnlistedDeathAction, removeUnlisted],
  ] as const)("to %s", (action, call, send) => {
    /** The draft, with a record to erase where the request is to undo one. */
    async function world(picks = 20) {
      const found = await draftWithPicks(picks);
      if (action === "undo") await addUnlisted(NAME);
      return found;
    }
    const kept = action === "undo" ? 1 : 0;
    const expectUntouched = async () => {
      await expectNoWrite();
      expect(await storedUnlisted()).toHaveLength(kept);
    };
    const refused = async (reason: string) => [
      {
        level: "warn",
        event: "unlisted_death_refused",
        userId: await userId("Caio"),
        action,
        reason,
      },
    ];

    it("answers null to someone not signed in, who is sent to `/`", async () => {
      const { draft } = await world();
      expect(await send(new Map(), draft, NAME)).toStrictEqual(DONE);
      await expectUntouched();
      expect(revalidatePath).toHaveBeenCalledWith("/");
      expect(unlistedLogs()).toEqual([]);
      expect(await visit()).toContain("Entrar com o Google");
    });

    it("answers null to a removed friend, even with a malformed form", async () => {
      const { friends } = await world();
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
      useBrowser(friends.Bia);
      expect(await call(new FormData())).toStrictEqual(DONE);
      await expectUntouched();
      expect(unlistedLogs()).toEqual([]);
    });

    it.each(MALFORMED)("answers failed to %s", async (_, change) => {
      const { friends, draft } = await world();
      const good = {
        year: "2027",
        startedAt: draft.startedAt,
        name: NAME,
        date: TODAY,
      };
      useBrowser(friends.Caio);
      expect(await call(formOf(change(good)))).toStrictEqual(FAILED);
      await expectUntouched();
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(unlistedLogs()).toStrictEqual(await refused("bad_request"));
    });

    it.each([null, undefined, "2027", { year: "2027" }, new URLSearchParams()])(
      "answers failed to %j, which is not a form",
      async (sent) => {
        const { friends } = await world();
        useBrowser(friends.Caio);
        expect(await call(sent as never)).toStrictEqual(FAILED);
        await expectUntouched();
        expect(unlistedLogs()).toStrictEqual(await refused("bad_request"));
      },
    );

    it("logs none of the text sent", async () => {
      const { friends } = await world();
      useBrowser(friends.Caio);
      const form = formOf({ year: "2030", name: "segredo@example.com" });
      expect(await call(form)).toStrictEqual(FAILED);
      expect(logged.join()).not.toContain("segredo");
    });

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
      const { friends, draft } = await world();
      const asked = change(draft);
      expect(await send(friends.Caio, asked, NAME)).toStrictEqual(UNDONE);
      await expectUntouched();
      expect(revalidatePath).toHaveBeenCalledWith(`/seasons/${asked.year}`);
      expect(unlistedLogs()).toEqual([]);
    });

    it("answers undone for a draft since replaced, writing nothing", async () => {
      const { friends, draft } = await world();
      await replace();
      expect(await send(friends.Caio, draft, NAME)).toStrictEqual(UNDONE);
      await expectNoWrite();
    });

    it("answers failed with 19 picks", async () => {
      const { friends, draft } = await world(19);
      expect(await send(friends.Caio, draft, NAME)).toStrictEqual(FAILED);
      await expectUntouched();
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(unlistedLogs()).toStrictEqual(await refused("not_over"));
    });

    it("answers failed when the database cannot be read, logging the code and no name", async () => {
      const { friends, draft } = await world();
      vi.mocked(findUnlistedSeason).mockRejectedValueOnce(
        Object.assign(new Error(NAME), { code: "P1001" }),
      );
      logged.length = 0;
      expect(await send(friends.Caio, draft, NAME)).toStrictEqual(FAILED);
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(unlistedLogs()).toStrictEqual([
        {
          level: "error",
          event: "unlisted_death_failed",
          action,
          code: "P1001",
          userId: await userId("Caio"),
          year: 2027,
        },
      ]);
      expect(logged.join()).not.toContain(NAME);
    });

    it("answers failed when the write changes no row and would be made again", async () => {
      const { friends, draft } = await world();
      const write =
        action === "record" ? saveUnlistedDeath : deleteUnlistedDeath;
      vi.mocked(write).mockResolvedValueOnce(null);
      expect(await send(friends.Caio, draft, NAME)).toStrictEqual(FAILED);
      expect(write).toHaveBeenCalledTimes(1);
      expect(await storedUnlisted()).toHaveLength(kept);
    });

    it("answers undone when the draft is replaced before the write", async () => {
      const { friends, draft } = await world();
      const write =
        action === "record" ? saveUnlistedDeath : deleteUnlistedDeath;
      vi.mocked(write).mockImplementationOnce((async (asked: never) => {
        await replace();
        const run =
          action === "record"
            ? real.saveUnlistedDeath
            : real.deleteUnlistedDeath;
        return run(asked);
      }) as never);
      expect(await send(friends.Caio, draft, NAME)).toStrictEqual(UNDONE);
      expect(await getDb().unlistedDeath.count()).toBe(0);
      expect(unlistedLogs()).toEqual([]);
    });
  });
});
