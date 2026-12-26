// Criteria 4 and 6 of docs/features/captain-choice.md: who is told which
// captain, and what never reaches the browser. The real sign-in, check, page and
// database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import {
  draftWithPicks,
  openCaptains,
  readCaptains,
  sentFor,
  setCaptain,
} from "@/testing/captain.harness";
import { enter } from "@/testing/draftPage.harness";
import {
  FRIENDS,
  LIST,
  logged,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const [, BIA] = FRIENDS;
const TO_BOARD = "/seasons/2027/draft";

describe.skipIf(!testDatabaseUrl)("captain-choice: who is told what", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
  });

  const enterEva = () => {
    vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
    return enter("Eva", { email: "eva@example.com" });
  };

  describe("criterion 4: nobody chooses knowing another's captain", () => {
    /** Ana's captain is turn 2, "Elis"; Duda's is turn 3, "Cartola". */
    async function anaAndDudaChose() {
      const world = await draftWithPicks();
      await setCaptain(2);
      await setCaptain(3);
      return world;
    }

    it("tells Caio, before his choice, only who has chosen", async () => {
      const { friends } = await anaAndDudaChose();
      expect(readCaptains(await openCaptains(friends.Caio)).friends).toEqual([
        ["Caio", "Ainda não escolheu"],
        ["Ana", "Já escolheu"],
        ["Duda", "Já escolheu"],
        ["Bia", "Ainda não escolheu"],
      ]);
    });

    it("sends Caio no other captain's name, turn or id", async () => {
      const { friends } = await anaAndDudaChose();
      const sent = await sentFor(friends.Caio);
      expect(sent).toContain('"chosen":true');
      // Both are in the lists, unmarked, and no captain is named.
      expect(sent).toContain(">Elis<");
      expect(sent).toContain(">Cartola<");
      expect(sent).not.toContain('"captain":"');
      expect(sent).not.toMatch(/"number":(2|3)[,}]/);
      for (const pick of await getDb().pick.findMany()) {
        expect(sent).not.toContain(pick.id);
      }
    });

    it("sends Caio the same whichever of her names Ana chose", async () => {
      const { friends } = await draftWithPicks();
      await setCaptain(2);
      const withFirst = await sentFor(friends.Caio);
      await getDb().seasonPlayer.updateMany({ data: { captainPickId: null } });
      await setCaptain(18);
      expect(await sentFor(friends.Caio)).toBe(withFirst);
    });

    it("names both captains to Caio once he has chosen", async () => {
      const { friends } = await anaAndDudaChose();
      await setCaptain(1);
      expect(readCaptains(await openCaptains(friends.Caio)).friends).toEqual([
        ["Caio", "Pelé"],
        ["Ana", "Elis"],
        ["Duda", "Cartola"],
        ["Bia", "Ainda não escolheu"],
      ]);
    });

    it("shows Eva, who replaced Bia after the draw, the captains and no choice", async () => {
      await anaAndDudaChose();
      const eva = await enterEva();
      const html = await openCaptains(eva);
      expect(readCaptains(html)).toStrictEqual({
        headings: ["Listas e capitães de 2027"],
        own: null,
        buttons: [],
        friends: [
          ["Caio", "Ainda não escolheu"],
          ["Ana", "Elis"],
          ["Duda", "Cartola"],
          ["Bia", "Ainda não escolheu"],
        ],
        links: [TO_BOARD, "/"],
      });
      expect(html).not.toContain("Seu capitão");
    });
  });

  describe("criterion 6: private", () => {
    it.each(["2027", "2028", "abc"])(
      "sends for %s no email, record id or normalized name, and logs nothing",
      async (segment) => {
        const { friends } = await draftWithPicks();
        await setCaptain(1);
        await setCaptain(2);
        const db = getDb();
        const ids = [
          ...(await db.user.findMany()),
          ...(await db.season.findMany()),
          ...(await db.seasonPlayer.findMany()),
          ...(await db.pick.findMany()),
        ].map((row) => row.id);
        expect(ids).toHaveLength(29);
        logged.length = 0;
        const sent = await sentFor(friends.Caio, segment);
        expect(sent).toContain("Listas e capitães");
        expect(sent).not.toContain("@");
        expect(sent).not.toContain("normalized");
        expect(sent).not.toContain(">elis<");
        expect(sent).not.toContain('"elis"');
        for (const id of ids) expect(sent).not.toContain(id);
        expect(logged).toEqual([]);
      },
    );
  });
});
