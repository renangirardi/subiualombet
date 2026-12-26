// Criterion 4 of docs/features/name-register.md: two sendings at once. A trigger
// holds the first one's transaction open until the second is seen waiting on it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { enterAll } from "@/testing/draftPage.harness";
import type { Browser } from "@/testing/friendRecords.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { holdEach, inOrder, releaseHolds } from "@/testing/heldRequests";
import { addNames, storedNames } from "@/testing/names.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const saved = (added: number, repeated: string[] = []) => ({
  problem: null,
  added,
  repeated,
  invalid: [],
});
const sql = (text: string) => getDb().$executeRawUnsafe(text);

describe.skipIf(!testDatabaseUrl)("name-register criterion 4", () => {
  useTestDatabase();
  setUpSignInWorld();
  let ana: Browser;
  let bia: Browser;
  beforeEach(async () => {
    [ana, bia] = await enterAll();
  });
  afterEach(releaseHolds);

  /**
   * Both sendings, the second starting while the first is not committed. The
   * fake browser has one jar for both, so each cookie is read before the next
   * sending replaces it.
   */
  const crossing = (one: string, two: string) =>
    inOrder(
      () => addNames(ana, one),
      () => addNames(bia, two),
    );

  it("stores one row and answers one added and one repeated when Ana and Bia add one name at once", async () => {
    await holdEach("AFTER", "INSERT ON famous_names");
    expect(await crossing("Pelé", "PELE")).toStrictEqual([
      saved(1),
      saved(0, ["PELE"]),
    ]);
    expect(await storedNames()).toEqual(["Pelé"]);
  });

  it("answers both null and stores each name once when two texts have them in opposite orders", async () => {
    await holdEach("BEFORE", "INSERT ON famous_names");
    // Held between the two rows: at "zeca teste", with "ana teste" in.
    await sql("DROP TRIGGER held ON famous_names");
    await sql(`CREATE TRIGGER held BEFORE INSERT ON famous_names FOR EACH ROW
      WHEN (NEW.normalized_name = 'zeca teste') EXECUTE FUNCTION held()`);
    expect(
      await crossing("Zeca Teste\nAna Teste", "Ana Teste\nZeca Teste"),
    ).toStrictEqual([saved(2), saved(0, ["Ana Teste", "Zeca Teste"])]);
    expect(await storedNames()).toEqual(["Ana Teste", "Zeca Teste"]);
  });
});
