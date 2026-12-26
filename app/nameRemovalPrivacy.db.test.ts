// Criterion 6 of docs/features/name-removal.md and its edge case "Logs": what a
// removal answers and logs, failures of the database included. The page's payload
// is in namesPrivacy.db.test.ts.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { removeNameAction } from "@/app/nameActions";
import { getDb } from "@/lib/db/getDb";
import { enterAll } from "@/testing/draftPage.harness";
import { useBrowser, type Browser } from "@/testing/friendRecords.harness";
import { logged, setUpSignInWorld } from "@/testing/googleSignIn.harness";
import {
  addNames,
  nameLogs,
  removalOf,
  removeName,
  storedNames,
  withoutTable,
} from "@/testing/names.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

// Its normalized form, "zelia exemplo", differs from it.
const NAME = "Zélia Exemplo";
const sql = (text: string) => getDb().$executeRawUnsafe(text);

describe.skipIf(!testDatabaseUrl)("name-removal criterion 6: private", () => {
  useTestDatabase();
  setUpSignInWorld();
  let ana: Browser;
  let anaId: string;
  beforeEach(async () => {
    [ana] = await enterAll();
    anaId = (
      await getDb().user.findFirstOrThrow({
        where: { email: "ana@example.com" },
      })
    ).id;
    await addNames(ana, NAME);
    vi.mocked(revalidatePath).mockClear();
    logged.length = 0;
    vi.mocked(console.info).mockClear();
  });
  afterEach(async () => {
    await sql("DROP TRIGGER IF EXISTS refuse ON famous_names");
    await sql("DROP FUNCTION IF EXISTS refuse()");
  });

  /** No name, the searched form of one, or an email, in any line. */
  function expectNoNameLogged() {
    const all = logged.join("\n");
    for (const text of ["Zélia", "zelia", "Exemplo", "exemplo", "@"]) {
      expect(all).not.toContain(text);
    }
  }

  it("answers `problem` alone, and logs names_removed with the friend's id and 1, then 0", async () => {
    expect(await removeName(ana, NAME)).toStrictEqual({ problem: null });
    expect(await removeName(ana, NAME)).toStrictEqual({ problem: null });
    const line = { level: "info", event: "names_removed", userId: anaId };
    expect(nameLogs()).toStrictEqual([
      { ...line, removed: 1 },
      { ...line, removed: 0 },
    ]);
    expectNoNameLogged();
  });

  it("logs names_remove_refused with the friend's id and the reason, and no name", async () => {
    useBrowser(ana);
    expect(await removeNameAction(removalOf(NAME, NAME))).toStrictEqual({
      problem: "failed",
    });
    expect(nameLogs()).toStrictEqual([
      {
        level: "warn",
        event: "names_remove_refused",
        userId: anaId,
        reason: "bad_request",
      },
    ]);
    expectNoNameLogged();
  });

  it("logs nothing for signed_out", async () => {
    expect(await removeName(new Map(), NAME)).toStrictEqual({
      problem: "signed_out",
    });
    expect(nameLogs()).toEqual([]);
    expectNoNameLogged();
  });

  it("keeps the name and logs no name when the statement fails with it in the error", async () => {
    await sql(`CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'refused %', OLD.name; END $$`);
    await sql(`CREATE TRIGGER refuse BEFORE DELETE ON famous_names
      FOR EACH ROW EXECUTE FUNCTION refuse()`);
    expect(await removeName(ana, NAME)).toStrictEqual({ problem: "failed" });
    expect(await storedNames()).toEqual([NAME]);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(nameLogs()).toMatchObject([
      { level: "error", event: "names_remove_failed", userId: anaId },
    ]);
    expectNoNameLogged();
  });

  it("answers failed and logs the code with the friend's id when the table is gone", async () => {
    const answer = await withoutTable("famous_names", () =>
      removeName(ana, NAME),
    );
    expect(answer).toStrictEqual({ problem: "failed" });
    expect(nameLogs()).toStrictEqual([
      {
        level: "error",
        event: "names_remove_failed",
        code: "P2021",
        userId: anaId,
      },
    ]);
    expectNoNameLogged();
  });

  it("answers failed and logs no id when the friend cannot be checked", async () => {
    const answer = await withoutTable("users", () => removeName(ana, NAME));
    expect(answer).toStrictEqual({ problem: "failed" });
    expect(await storedNames()).toEqual([NAME]);
    const lines = nameLogs();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ event: "names_remove_failed" });
    expect(lines[0]).not.toHaveProperty("userId");
    expectNoNameLogged();
  });
});
