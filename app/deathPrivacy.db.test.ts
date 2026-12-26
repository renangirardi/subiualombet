// Criterion 6 of docs/features/death-record.md, "private": nothing about a death
// tells a captain, and what reaches the browser. The real sign-in, check, page,
// actions and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { draftWithPicks, sentFor, setCaptain } from "@/testing/captain.harness";
import {
  addDeath,
  deathLogs,
  NOON,
  recordDeath,
  removeDeath,
} from "@/testing/death.harness";
import { logged, setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

describe.skipIf(!testDatabaseUrl)("death-record criterion 6: private", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOON);
  });

  const noCaptain = () =>
    getDb().seasonPlayer.updateMany({ data: { captainPickId: null } });

  // Turn 2 is "Elis", whose death is recorded; turn 18 is alive; turn 1 is
  // "Pelé", dead, and in Caio's own list.
  it("sends Caio, before his choice, the same whether Ana's captain is Elis or turn 18", async () => {
    const { friends } = await draftWithPicks();
    await addDeath(1);
    await addDeath(2, "2027-07-01", "Ana");
    await setCaptain(2);
    const deadCaptain = await sentFor(friends.Caio);
    await noCaptain();
    await setCaptain(18);
    const liveCaptain = await sentFor(friends.Caio);
    // Guards against comparing two pages with no death on them.
    expect(deadCaptain).toContain("Subiu a lomba em 01/07/2027");
    expect(deadCaptain).toContain('"chosen":true');
    expect(deadCaptain).not.toContain('"captain":"');
    expect(liveCaptain).toBe(deadCaptain);
  });

  // Both captains are tried over one draft, so every id is the same and the
  // lines can be compared whole.
  it("answers and logs a record and an undo of turn 2 alike, with turn 2 or turn 18 as Ana's captain", async () => {
    const { friends, draft } = await draftWithPicks();
    async function askedWith(captain: number) {
      await setCaptain(captain);
      logged.length = 0;
      vi.mocked(console.info).mockClear();
      const answers = [
        await recordDeath(friends.Caio, draft, 2),
        await recordDeath(friends.Caio, draft, 2, "2027-07-27"),
        await removeDeath(friends.Caio, draft, 2, "2027-07-27"),
        await removeDeath(friends.Caio, draft, 2),
      ];
      return { answers, lines: [...logged], deaths: deathLogs() };
    }
    const own = await askedWith(2);
    const other = await askedWith(18);
    expect(own.answers).toStrictEqual([
      { problem: null },
      { problem: "already_recorded" },
      { problem: "changed" },
      { problem: null },
    ]);
    const keys = own.deaths.map((line) => [
      line.event,
      Object.keys(line).sort(),
    ]);
    const fields = [
      "date",
      "event",
      "level",
      "number",
      "seasonId",
      "userId",
      "year",
    ];
    expect(keys).toStrictEqual([
      ["death_recorded", fields],
      ["death_removed", fields],
    ]);
    expect(other.answers).toStrictEqual(own.answers);
    // Every line written, values and all.
    expect(other.lines).toStrictEqual(own.lines);
    expect(own.lines.join()).not.toContain("Elis");
  });

  it("sends no email, record id, normalized name or recorder of a death", async () => {
    const { friends } = await draftWithPicks();
    await setCaptain(1);
    await addDeath(1, "2027-07-28", "Bia");
    await addDeath(2, "2027-07-28", "Duda");
    const db = getDb();
    const ids = [
      ...(await db.user.findMany()),
      ...(await db.season.findMany()),
      ...(await db.seasonPlayer.findMany()),
      ...(await db.pick.findMany()),
      ...(await db.death.findMany()),
    ].map((row) => row.id);
    expect(ids).toHaveLength(31);
    logged.length = 0;
    const sent = await sentFor(friends.Caio);
    expect(sent).toContain("Subiu a lomba em 28/07/2027");
    expect(sent).not.toContain("@");
    expect(sent).not.toContain("normalized");
    expect(sent).not.toContain('"elis"');
    expect(sent).not.toContain("recordedBy");
    for (const id of ids) expect(sent).not.toContain(id);
    // The deaths reach the browser as a turn and a date, and nothing else.
    const deaths = /"deaths":(\[[^\]]*\])/.exec(sent)![1];
    expect(
      (JSON.parse(deaths) as object[]).map((death) => Object.keys(death)),
    ).toStrictEqual([
      ["number", "date"],
      ["number", "date"],
    ]);
    expect(logged).toEqual([]);
  });
});
