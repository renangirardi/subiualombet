// Criterion 6 (privacy) of docs/features/draft-order.md, and its edge cases
// about a stored order: the real sign-in, check, page, action and database.
import { describe, expect, it, vi } from "vitest";
import avatar from "@/components/art/FriendAvatar.module.css";
import { getDb } from "@/lib/db/getDb";
import {} from "@/testing/draft.harness";
import {
  DONE,
  FAILED,
  NAMES,
  confirm,
  enter,
  enterAll,
  fills,
  load,
  read,
  storedNames,
} from "@/testing/draftPage.harness";
import { type Browser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import HomePage from "./page";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const [ANA, BIA, CAIO, DUDA] = FRIENDS;

describe.skipIf(!testDatabaseUrl)(
  "draft order: privacy and the stored order",
  () => {
    useTestDatabase();
    // The clock starts on 31 December 2025 in São Paulo: 2026 is suggested.
    setUpSignInWorld();

    describe("criterion 6: private", () => {
      async function recordIds(): Promise<string[]> {
        const db = getDb();
        const rows = [
          ...(await db.user.findMany()),
          ...(await db.season.findMany()),
          ...(await db.seasonPlayer.findMany()),
        ];
        return rows.map((row) => row.id);
      }

      /** The HTML, and every prop the server hands down, for client code too. */
      async function sent(browser: Browser): Promise<string> {
        const html = await load(browser);
        const searchParams = Promise.resolve({});
        const tree = await HomePage({ searchParams });
        return html + JSON.stringify(tree);
      }

      it.each([
        ["waiting", ["Ana", "Bia"], false],
        ["ready to start", NAMES, false],
        ["started", NAMES, true],
      ])(
        "sends no email and no record id while %s",
        async (_, names, start) => {
          const browsers = [];
          for (const name of names) browsers.push(await enter(name));
          if (start) await confirm(browsers[0], 2026);
          const text = await sent(browsers[0]);
          // The props are there to be searched.
          expect(text).toContain('"state":{"order":');
          expect(text).not.toContain("@");
          for (const id of await recordIds()) expect(text).not.toContain(id);
        },
      );

      it("answers a start, a stale one and a refused one with only `failed`", async () => {
        const [ana, bia] = await enterAll();
        expect(await confirm(ana, 2026)).toStrictEqual(DONE);
        expect(await confirm(bia, 2026)).toStrictEqual(DONE);
        expect(await confirm(bia, 2025)).toStrictEqual(FAILED);
      });
    });

    describe("edge cases of the stored order", () => {
      it("keeps a replaced friend, in the neutral fill, and not the new one", async () => {
        const [ana, bia] = await enterAll();
        await confirm(ana, 2026);
        const names = await storedNames(2026);
        vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
        const eva = await enter("Eva", { email: "eva@example.com" });
        const html = await load(eva);
        expect(read(html).players).toEqual(names);
        expect(fills(html)[names.indexOf("Bia")]).toBe(avatar.neutral);
        expect(fills(html).filter((f) => f === avatar.neutral)).toHaveLength(1);
        expect(read(html).button).toEqual([]);
        expect(await load(bia)).toContain("Entrar com o Google");
      });

      it("keeps the order and changes the colors when the list is reordered", async () => {
        const [ana] = await enterAll();
        await confirm(ana, 2026);
        const names = await storedNames(2026);
        const colors = [
          avatar.primary,
          avatar.success,
          avatar.textMuted,
          avatar.moon,
        ];
        const first = await load(ana);
        expect(fills(first)).toEqual(
          names.map((n) => colors[NAMES.indexOf(n)]),
        );
        vi.stubEnv("ALLOWED_EMAILS", [DUDA, CAIO, BIA, ANA].join(","));
        const second = await load(ana);
        expect(read(second).players).toEqual(names);
        expect(fills(second)).toEqual(
          names.map((n) => colors[3 - NAMES.indexOf(n)]),
        );
      });

      it("shows the name of a later sign-in, or a stand-in for an empty one", async () => {
        const [ana] = await enterAll();
        await confirm(ana, 2026);
        const names = await storedNames(2026);
        vi.setSystemTime(new Date("2026-01-02T00:00:00Z"));
        await enter("Bia", { name: "Beatriz" });
        await enter("Caio", { name: "" });
        const renamed = names.map((name) =>
          name === "Bia"
            ? "Beatriz"
            : name === "Caio"
              ? "Amigo sem nome"
              : name,
        );
        expect(read(await load(ana)).players).toEqual(renamed);
      });

      it("names an empty name among those who are in", async () => {
        await enter("Ana");
        const caio = await enter("Caio", { name: "" });
        expect(read(await load(caio)).joined).toEqual([
          "Ana",
          "Amigo sem nome",
        ]);
      });
    });
  },
);
