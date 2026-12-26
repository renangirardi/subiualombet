// Criterion 5 of docs/features/death-record.md: each case of the sequence
// changes nothing and gives its answer, for both actions. The real sign-in,
// check, actions and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteDeath, saveDeath } from "@/lib/db/deaths";
import { getDb } from "@/lib/db/getDb";
import type { DraftId } from "@/lib/draft/draftState";
import { draftWithPicks } from "@/testing/captain.harness";
import {
  addDeath,
  deathForm,
  deathLogs,
  NOON,
  recordDeath,
  removeDeath,
  storedDeaths,
  TODAY,
} from "@/testing/death.harness";
import { addDraft, formOf } from "@/testing/draftPick.harness";
import { useBrowser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  logged,
  setUpSignInWorld,
  visit,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { recordDeathAction, removeDeathAction } from "./deathActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The real queries: wrapped so that a test can act before a write.
vi.mock("@/lib/db/deaths", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/deaths")>();
  return {
    ...actual,
    saveDeath: vi.fn(actual.saveDeath),
    deleteDeath: vi.fn(actual.deleteDeath),
  };
});
const real =
  await vi.importActual<typeof import("@/lib/db/deaths")>("@/lib/db/deaths");

const [, BIA] = FRIENDS;
const DONE = { problem: null };
const FAILED = { problem: "failed" };
const UNDONE = { problem: "undone" };

type Good = Record<"year" | "startedAt" | "number" | "date", string>;
type Fields = Parameters<typeof formOf>[0];
const file = new Blob(["1"]);
const without = (good: Good, field: string) =>
  Object.fromEntries(Object.entries(good).filter(([key]) => key !== field));

const MALFORMED: [string, (good: Good) => Fields][] = [
  ...(["year", "startedAt", "number", "date"] as const).flatMap(
    (field): [string, (good: Good) => Fields][] => [
      [`no ${field}`, (g) => without(g, field)],
      [`a repeated ${field}`, (g) => ({ ...g, [field]: [g[field], g[field]] })],
      [`a ${field} that is a file`, (g) => ({ ...g, [field]: file })],
    ],
  ),
  ["a year before 2000", (g) => ({ ...g, year: "1999" })],
  ["a year after 2100", (g) => ({ ...g, year: "2101" })],
  ["a year of five digits", (g) => ({ ...g, year: "02027" })],
  ["turn 0", (g) => ({ ...g, number: "0" })],
  ["turn 21", (g) => ({ ...g, number: "21" })],
  ["a turn of three digits", (g) => ({ ...g, number: "001" })],
  ["a signed turn", (g) => ({ ...g, number: "+1" })],
  ["an empty turn", (g) => ({ ...g, number: "" })],
  ["only a date as startedAt", (g) => ({ ...g, startedAt: "2027-07-28" })],
  ["29 February 2027", (g) => ({ ...g, date: "2027-02-29" })],
  ["a date as it is shown", (g) => ({ ...g, date: "28/07/2027" })],
  ["a date with a time", (g) => ({ ...g, date: "2027-07-28T00:00:00Z" })],
  ["a date without leading zeros", (g) => ({ ...g, date: "2027-7-28" })],
  ["an empty date", (g) => ({ ...g, date: "" })],
];

describe.skipIf(!testDatabaseUrl)("death-record criterion 5: refusals", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOON);
    vi.mocked(saveDeath).mockReset().mockImplementation(real.saveDeath);
    vi.mocked(deleteDeath).mockReset().mockImplementation(real.deleteDeath);
    vi.mocked(revalidatePath).mockClear();
  });

  const userId = async (name: string) =>
    (
      await getDb().user.findUniqueOrThrow({
        where: { email: `${name.toLowerCase()}@example.com` },
      })
    ).id;

  async function expectNoWrite() {
    expect(saveDeath).not.toHaveBeenCalled();
    expect(deleteDeath).not.toHaveBeenCalled();
  }

  async function replace(): Promise<DraftId> {
    const db = getDb();
    await db.pick.deleteMany();
    await db.season.deleteMany();
    vi.setSystemTime(Date.now() + 60_000);
    return addDraft(2027);
  }

  describe.each([
    ["record", recordDeathAction, recordDeath],
    ["undo", removeDeathAction, removeDeath],
  ] as const)("to %s", (action, call, send) => {
    /** The draft, with a death to erase where the request is to undo one. */
    async function world(picks = 20) {
      const found = await draftWithPicks(picks);
      if (action === "undo") await addDeath(1);
      return found;
    }
    const kept = action === "undo" ? 1 : 0;
    const expectUntouched = async () => {
      await expectNoWrite();
      expect(await storedDeaths()).toHaveLength(kept);
    };
    const refused = async (reason: string) => [
      {
        level: "warn",
        event: "death_refused",
        userId: await userId("Caio"),
        action,
        reason,
      },
    ];

    it("answers null to someone not signed in, who is sent to `/`", async () => {
      const { draft } = await world();
      expect(await send(new Map(), draft, 1)).toStrictEqual(DONE);
      await expectUntouched();
      expect(revalidatePath).toHaveBeenCalledWith("/");
      expect(deathLogs()).toEqual([]);
      expect(await visit()).toContain("Entrar com o Google");
    });

    it("answers null to a removed friend, even with a malformed form", async () => {
      const { friends } = await world();
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
      useBrowser(friends.Bia);
      expect(await call(new FormData())).toStrictEqual(DONE);
      await expectUntouched();
      expect(deathLogs()).toEqual([]);
    });

    it.each(MALFORMED)("answers failed to %s", async (_, change) => {
      const { friends, draft } = await world();
      const good = {
        year: "2027",
        startedAt: draft.startedAt,
        number: "1",
        date: TODAY,
      };
      useBrowser(friends.Caio);
      expect(await call(formOf(change(good)))).toStrictEqual(FAILED);
      await expectUntouched();
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(deathLogs()).toStrictEqual(await refused("bad_request"));
    });

    it.each([null, undefined, "2027", { year: "2027" }, new URLSearchParams()])(
      "answers failed to %j, which is not a form",
      async (sent) => {
        const { friends } = await world();
        useBrowser(friends.Caio);
        expect(await call(sent as never)).toStrictEqual(FAILED);
        await expectUntouched();
        expect(deathLogs()).toStrictEqual(await refused("bad_request"));
      },
    );

    it("logs none of the text sent", async () => {
      const { friends } = await world();
      useBrowser(friends.Caio);
      const form = formOf({ year: "2030", date: "segredo@example.com" });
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
      expect(await send(friends.Caio, asked, 1)).toStrictEqual(UNDONE);
      await expectUntouched();
      expect(revalidatePath).toHaveBeenCalledWith(`/seasons/${asked.year}`);
      expect(deathLogs()).toEqual([]);
    });

    it("answers undone for a draft since replaced, writing nothing in the new one", async () => {
      const { friends, draft } = await world();
      await replace();
      expect(await send(friends.Caio, draft, 1)).toStrictEqual(UNDONE);
      await expectNoWrite();
      expect(await getDb().death.count()).toBe(0);
    });

    it("answers failed with 19 picks", async () => {
      const { friends, draft } = await world(19);
      expect(await send(friends.Caio, draft, 1)).toStrictEqual(FAILED);
      await expectUntouched();
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(deathLogs()).toStrictEqual(await refused("not_over"));
    });
  });

  describe("steps 5 to 7", () => {
    it("answers null to an undo of a turn with no death, writing and logging nothing", async () => {
      const { friends, draft } = await draftWithPicks();
      expect(await removeDeath(friends.Caio, draft, 1)).toStrictEqual(DONE);
      await expectNoWrite();
      expect(deathLogs()).toEqual([]);
      expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027");
    });

    it("answers null to a record already stored with this date, keeping who recorded it", async () => {
      const { friends, draft } = await draftWithPicks();
      await addDeath(1);
      expect(await recordDeath(friends.Bia, draft, 1)).toStrictEqual(DONE);
      await expectNoWrite();
      expect(await storedDeaths()).toStrictEqual([
        { number: 1, date: TODAY, by: "Ana" },
      ]);
      expect(deathLogs()).toEqual([]);
    });

    it.each([
      ["record", recordDeath, "already_recorded"],
      ["undo", removeDeath, "changed"],
    ] as const)(
      "answers to %s a death stored with another date, keeping it",
      async (_, send, problem) => {
        const { friends, draft } = await draftWithPicks();
        await addDeath(1, "2027-07-27");
        expect(await send(friends.Bia, draft, 1)).toStrictEqual({ problem });
        await expectNoWrite();
        expect((await storedDeaths())[0].date).toBe("2027-07-27");
        expect(deathLogs()).toEqual([]);
        expect(revalidatePath).toHaveBeenCalledWith("/seasons/2027");
      },
    );
  });

  describe("a write that changes no row, or is refused: decided again", () => {
    it("keeps a record made with another date between the check and the deletion", async () => {
      const { friends, draft } = await draftWithPicks();
      await addDeath(1);
      vi.mocked(deleteDeath).mockImplementationOnce(async (asked) => {
        await getDb().death.deleteMany();
        await addDeath(1, "2027-07-27", "Bia");
        return real.deleteDeath(asked);
      });
      expect(await removeDeath(friends.Caio, draft, 1)).toStrictEqual({
        problem: "changed",
      });
      expect(await storedDeaths()).toStrictEqual([
        { number: 1, date: "2027-07-27", by: "Bia" },
      ]);
      expect(deathLogs()).toEqual([]);
    });

    it.each([
      ["record", saveDeath, recordDeath],
      ["undo", deleteDeath, removeDeath],
    ] as const)(
      "answers undone to %s when the draft is replaced before the write",
      async (action, write, send) => {
        const { friends, draft } = await draftWithPicks();
        if (action === "undo") await addDeath(1);
        vi.mocked(write).mockImplementationOnce((async (asked: never) => {
          await replace();
          return (
            real[write === saveDeath ? "saveDeath" : "deleteDeath"] as (
              a: never,
            ) => Promise<string | null>
          )(asked);
        }) as never);
        expect(await send(friends.Caio, draft, 1)).toStrictEqual(UNDONE);
        expect(await getDb().death.count()).toBe(0);
        expect(deathLogs()).toEqual([]);
      },
    );
  });

  it("answers failed to the page of a draft that has since lost a pick", async () => {
    const { friends, draft } = await draftWithPicks();
    await getDb().pick.deleteMany({ where: { number: 20 } });
    useBrowser(friends.Caio);
    expect(await recordDeathAction(deathForm(draft, 1))).toStrictEqual(FAILED);
    expect(await getDb().death.count()).toBe(0);
  });
});
