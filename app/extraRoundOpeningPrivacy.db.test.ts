// Criterion 6 of docs/features/extra-round-opening.md, on the server: hidden
// captains stay hidden, and nothing private is sent. The real sign-in, check,
// page, actions and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { setCaptain } from "@/testing/captain.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import {
  FEBRUARY_10,
  askCancelling,
  askOpening,
  dryWorld,
  fullWorld,
  openedAtOf,
  roundLogs,
  yearPage,
} from "@/testing/roundOpening.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

describe.skipIf(!testDatabaseUrl)("extra-round-opening: private", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(FEBRUARY_10);
  });

  describe("extra-round-opening criterion 6: private", () => {
    it("sends Caio the same, offer and open round included, whether Bia's captain is turn 4 or 5", async () => {
      const { friends, draft } = await dryWorld();
      const seen = async (turn: number) => {
        await getDb().extraRound.deleteMany();
        await setCaptain(turn);
        const offered = (await yearPage(friends.Caio)).sent;
        const answer = await askOpening(friends.Caio, draft, 1);
        const opened = (await yearPage(friends.Caio)).sent;
        const cancelled = await askCancelling(
          friends.Caio,
          draft,
          6,
          await openedAtOf(6),
        );
        return { offered, answer, opened, cancelled };
      };
      const four = await seen(4);
      expect(four.offered).toContain("Abrir a rodada 6");
      expect(four.opened).toContain("Cancelar a rodada 6");
      expect(await seen(5)).toStrictEqual(four);
    });

    it("logs the same of a refusal and of a success whatever Bia's captain is", async () => {
      const { friends, draft } = await dryWorld();
      const logged = async (turn: number) => {
        await getDb().extraRound.deleteMany();
        await setCaptain(turn);
        vi.mocked(console.info).mockClear();
        vi.mocked(console.warn).mockClear();
        await askOpening(friends.Caio, draft, 2);
        await askOpening(friends.Caio, draft, 1);
        return roundLogs().map((line) => ({ ...line, time: null }));
      };
      const four = await logged(4);
      expect(four).toHaveLength(2);
      expect(await logged(5)).toStrictEqual(four);
    });

    it("sends no email, record id or normalized name, with an offer or an open round", async () => {
      const { friends, draft } = await fullWorld();
      const db = getDb();
      for (const { id, number } of await db.pick.findMany()) {
        await db.pick.update({
          where: { id },
          data: { normalizedName: `normalized-${number}` },
        });
      }
      const pages = [(await yearPage(friends.Caio)).sent];
      await askOpening(friends.Ana, draft, 1);
      pages.push((await yearPage(friends.Caio)).sent);
      const rows = [
        ...(await db.user.findMany()),
        ...(await db.season.findMany()),
        ...(await db.seasonPlayer.findMany()),
        ...(await db.pick.findMany()),
        ...(await db.extraRound.findMany()),
        ...(await db.death.findMany()),
        ...(await db.unlistedDeath.findMany()),
      ];
      for (const sent of pages) {
        expect(sent).not.toContain("@example.com");
        expect(sent).not.toContain("normalized-");
        for (const { id } of rows) expect(sent).not.toContain(id);
      }
    });
  });
});
