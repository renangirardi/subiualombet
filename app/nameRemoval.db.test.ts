// Criteria 2 and 3 of docs/features/name-removal.md on the server: what a removal
// deletes, what the others then see, and the picks it leaves alone. The real
// sign-in, actions, page, route and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as listNames } from "@/app/api/names/route";
import { correctAction, pickAction } from "@/app/draftActions";
import { getDb } from "@/lib/db/getDb";
import { addDeath } from "@/testing/death.harness";
import { setCaptain } from "@/testing/captain.harness";
import {
  draftOf2027,
  pickForm,
  storedPicks,
  type Friends,
} from "@/testing/draftPick.harness";
import { enterAll } from "@/testing/draftPage.harness";
import {
  useBrowser as switchTo,
  type Browser,
} from "@/testing/friendRecords.harness";
import { setUpSignInWorld } from "@/testing/googleSignIn.harness";
import {
  addNames,
  listed,
  openNames,
  removeName,
  storedNames,
  storedRows,
} from "@/testing/names.harness";
import { correctionForm, records } from "@/testing/pickCorrection.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: vi.fn() }),
}));

const REMOVED = { problem: null };
const NOT_REGISTERED = { problem: "not_registered" };
const ADDED = { problem: null, added: 1, repeated: [], invalid: [] };

/** What the list of a pick or a correction is given as it opens. */
async function listOfDraft(browser: Browser): Promise<string[]> {
  switchTo(browser);
  const { names } = (await (await listNames()).json()) as { names: string[] };
  return names;
}

describe.skipIf(!testDatabaseUrl)("name-removal criterion 2: remove it", () => {
  useTestDatabase();
  setUpSignInWorld();
  let ana: Browser;
  let bia: Browser;
  beforeEach(async () => {
    [ana, bia] = await enterAll();
    await addNames(ana, "Pelle\nPelé\nZico");
    vi.mocked(revalidatePath).mockClear();
  });

  it("deletes the row Ana registered, and no other, when Bia removes it", async () => {
    const others = (await storedRows()).filter((row) => row.name !== "Pelle");
    expect(await removeName(bia, "Pelle")).toStrictEqual(REMOVED);
    expect(await storedRows()).toStrictEqual(others);
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith("/names");
  });

  it("is gone on Ana's next load and from the next opening of the draft's list", async () => {
    await removeName(bia, "Pelle");
    expect(listed(await openNames(ana))).toEqual(["Pelé", "Zico"]);
    expect((await listOfDraft(ana)).sort()).toEqual(["Pelé", "Zico"]);
  });

  it("can be registered again, and then removed again", async () => {
    await removeName(bia, "Pelle");
    expect(await addNames(ana, "Pelle")).toStrictEqual(ADDED);
    expect(await removeName(ana, "Pelle")).toStrictEqual(REMOVED);
    expect(await storedNames()).toEqual(["Pelé", "Zico"]);
  });

  it("leaves no row and the empty sentence when the last name goes", async () => {
    for (const name of ["Pelle", "Pelé", "Zico"]) await removeName(bia, name);
    expect(await storedNames()).toEqual([]);
    const html = await openNames(ana);
    expect(html).toContain("Ainda não há nomes cadastrados.");
    expect(html).not.toContain('type="search"');
  });
});

describe.skipIf(!testDatabaseUrl)("name-removal criterion 3: picks", () => {
  useTestDatabase();
  setUpSignInWorld();
  let friends: Friends;
  let draft: Awaited<ReturnType<typeof draftOf2027>>["draft"];
  beforeEach(async () => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    ({ friends, draft } = await draftOf2027());
    await addNames(friends.Ana, "Pelle\nPelé\nZico");
    expect(await send("Caio", 1, "Pelle")).toStrictEqual(REMOVED);
  });

  function send(friend: string, number: number, name: string) {
    switchTo(friends[friend]);
    return pickAction(pickForm(draft, number, name));
  }

  function correctTo(current: string, name: string) {
    switchTo(friends.Caio);
    return correctAction(correctionForm(draft, 1, current, name));
  }

  const everyRow = async () => ({
    picks: await records(),
    players: await getDb().seasonPlayer.findMany({ orderBy: { id: "asc" } }),
    deaths: await getDb().death.findMany(),
  });

  it("leaves every pick, captain and death row as it was", async () => {
    await setCaptain(1);
    await addDeath(1);
    const before = await everyRow();
    expect(await removeName(friends.Bia, "Pelle")).toStrictEqual(REMOVED);
    expect(await everyRow()).toStrictEqual(before);
    expect(await storedNames()).toEqual(["Pelé", "Zico"]);
  });

  it("lets Caio register `Pelé` anew and correct his pick to it", async () => {
    await removeName(friends.Bia, "Pelle");
    await removeName(friends.Bia, "Pelé");
    expect(await addNames(friends.Caio, "Pelé")).toStrictEqual(ADDED);
    expect(await correctTo("Pelle", "Pelé")).toStrictEqual(REMOVED);
    expect((await storedPicks()).map((pick) => pick.name)).toEqual(["Pelé"]);
  });

  it.each([
    ["a pick", () => send("Ana", 2, "Pelé")],
    ["a correction", () => correctTo("Pelle", "Pelé")],
  ])(
    "answers not_registered to %s of a removed name, saving nothing",
    async (_, request) => {
      await removeName(friends.Bia, "Pelé");
      const before = await records();
      expect(await request()).toStrictEqual(NOT_REGISTERED);
      expect(await records()).toStrictEqual(before);
    },
  );
});
