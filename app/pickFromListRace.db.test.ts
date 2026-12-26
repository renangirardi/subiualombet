// docs/features/pick-from-list.md, "The server" steps 9 and 10, and the edge
// cases where something happens to the name while its pick is on its way.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pickAction } from "@/app/draftActions";
import { getDb } from "@/lib/db/getDb";
import type { DraftId } from "@/lib/draft/draftState";
import {
  draftOf2027,
  pickForm,
  pickLogs,
  storedPicks,
  type Friends,
} from "@/testing/draftPick.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import { holdEach, inOrder, releaseHolds } from "@/testing/heldRequests";
import { addNames, storedNames } from "@/testing/names.harness";
import { correct } from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const SAVED = { problem: null };
const TAKEN = { problem: "name_taken" };
const sql = (text: string) => getDb().$executeRawUnsafe(text);

describe.skipIf(!testDatabaseUrl)("pick-from-list: crossing requests", () => {
  useTestDatabase();
  setUpSignInWorld();
  let friends: Friends;
  let draft: DraftId;
  beforeEach(async () => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    ({ friends, draft } = await draftOf2027());
    await addNames(friends.Ana, "Zico\nPelé");
    switchTo(friends.Caio);
    await pickAction(pickForm(draft, 1, "Zico"));
  });
  afterEach(releaseHolds);

  function send(browser: Browser, number: number, name: string) {
    switchTo(browser);
    return pickAction(pickForm(draft, number, name));
  }

  const picked = async () => (await storedPicks()).map((each) => each.name);

  it("saves the pick with its copy when the name is deleted by hand after the check", async () => {
    await holdEach("BEFORE", "INSERT ON picks");
    await sql(`CREATE TRIGGER held BEFORE DELETE ON famous_names
      FOR EACH ROW EXECUTE FUNCTION held()`);
    const [answer] = await inOrder(
      () => send(friends.Ana, 2, "PELE"),
      // Async: Prisma sends nothing until the promise is awaited.
      async () =>
        await sql("DELETE FROM famous_names WHERE normalized_name = 'pele'"),
      "advisory",
    );
    expect(answer).toStrictEqual(SAVED);
    expect(await picked()).toEqual(["Zico", "Pelé"]);
    expect(await storedNames()).toEqual(["Zico"]);
  });

  it("answers name_taken to a pick that loses to a correction to the same name in other letters", async () => {
    await holdEach("AFTER", "UPDATE ON picks");
    const answers = await inOrder(
      () => correct(friends.Caio, draft, 1, "Zico", "Pelé"),
      () => send(friends.Ana, 2, "PELE"),
    );
    expect(answers).toStrictEqual([SAVED, TAKEN]);
    expect(await picked()).toEqual(["Pelé"]);
    expect(pickLogs().filter((line) => line.level !== "info")).toEqual([]);
  });

  it("answers name_taken to a correction that loses to the pick of the registered spelling", async () => {
    await holdEach("AFTER", "INSERT ON picks");
    const answers = await inOrder(
      () => send(friends.Ana, 2, "pele"),
      () => correct(friends.Caio, draft, 1, "Zico", "PELE"),
    );
    expect(answers).toStrictEqual([SAVED, TAKEN]);
    expect(await picked()).toEqual(["Zico", "Pelé"]);
  });

  it("answers not_registered to a pick that crosses the registration of its name, and saves it when sent again", async () => {
    const during = await getDb().$transaction(async (tx) => {
      await tx.famousName.create({
        data: { name: "Gal", normalizedName: "gal" },
      });
      return send(friends.Ana, 2, "Gal");
    });
    expect(during).toStrictEqual({ problem: "not_registered" });
    expect(await send(friends.Ana, 2, "Gal")).toStrictEqual(SAVED);
    expect(await picked()).toEqual(["Zico", "Gal"]);
  });
});
