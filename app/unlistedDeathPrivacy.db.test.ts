// Criterion 6 of docs/features/unlisted-death.md, "private": nothing here tells a
// captain, and what reaches the browser. The real sign-in, check, page, actions
// and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { draftWithPicks, sentFor, setCaptain } from "@/testing/captain.harness";
import { NOON } from "@/testing/death.harness";
import { logged, setUpSignInWorld } from "@/testing/googleSignIn.harness";
import {
  addUnlisted,
  recordUnlisted,
  removeUnlisted,
  unlistedLogs,
} from "@/testing/unlistedDeath.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

describe.skipIf(!testDatabaseUrl)("unlisted-death criterion 6: private", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(NOON);
  });

  const noCaptain = () =>
    getDb().seasonPlayer.updateMany({ data: { captainPickId: null } });

  it("sends Caio, before his choice, the same whether Ana's captain is turn 2 or turn 18", async () => {
    const { friends } = await draftWithPicks();
    await addUnlisted("Tim Maia");
    await setCaptain(2);
    const second = await sentFor(friends.Caio);
    await noCaptain();
    await setCaptain(18);
    const eighteenth = await sentFor(friends.Caio);
    // Guards against comparing two pages without the section.
    expect(second).toContain("Fora das listas");
    expect(second).toContain("Tim Maia");
    expect(second).toContain('"chosen":true');
    expect(second).not.toContain('"captain":"');
    expect(eighteenth).toBe(second);
  });

  // Both captains are tried over one draft, so every id is the same and the
  // lines can be compared whole.
  it("answers and logs requests about Elis alike, with turn 2 or turn 18 as Ana's captain", async () => {
    const { friends, draft } = await draftWithPicks();
    async function askedWith(captain: number) {
      await setCaptain(captain);
      logged.length = 0;
      const answers = [
        await recordUnlisted(friends.Caio, draft, "Elis"),
        await removeUnlisted(friends.Caio, draft, "Elis"),
      ];
      return { answers, lines: [...logged] };
    }
    const own = await askedWith(2);
    const other = await askedWith(18);
    expect(own.answers).toStrictEqual([
      { problem: "on_list" },
      { problem: null },
    ]);
    expect(other).toStrictEqual(own);
    expect(own.lines).toEqual([]);
    expect(unlistedLogs()).toEqual([]);
  });

  it("sends no email, record id, normalized name or recorder, only names and dates", async () => {
    const { friends } = await draftWithPicks();
    await setCaptain(1);
    await addUnlisted("Tim Maia", "2027-07-28", "Bia");
    await addUnlisted("Jô Soares", "2027-03-01", "Duda");
    const db = getDb();
    const ids = [
      ...(await db.user.findMany()),
      ...(await db.season.findMany()),
      ...(await db.unlistedDeath.findMany()),
    ].map((row) => row.id);
    expect(ids).toHaveLength(7);
    logged.length = 0;
    const sent = await sentFor(friends.Caio);
    expect(sent).toContain("Jô Soares");
    expect(sent).not.toContain("@");
    expect(sent).not.toContain("normalized");
    expect(sent).not.toContain("jo soares");
    expect(sent).not.toContain("tim maia");
    expect(sent).not.toContain("recordedBy");
    for (const id of ids) expect(sent).not.toContain(id);
    const list = /"unlisted":(\[[^\]]*\])/.exec(sent)![1];
    expect(JSON.parse(list)).toStrictEqual([
      { name: "Tim Maia", date: "2027-07-28" },
      { name: "Jô Soares", date: "2027-03-01" },
    ]);
    expect(logged).toEqual([]);
  });
});
