// Criterion 4 of docs/features/name-removal.md: what removes nothing, the exact
// spelling as the identity, and requests that cross, the first transaction held
// open until the second waits on it.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { removeNameAction } from "@/app/nameActions";
import { getDb } from "@/lib/db/getDb";
import { enterAll } from "@/testing/draftPage.harness";
import { useBrowser, type Browser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import { holdEach, inOrder, releaseHolds } from "@/testing/heldRequests";
import {
  addNames,
  nameLogs,
  removalOf,
  removeName,
  storedNames,
} from "@/testing/names.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const REMOVED = { problem: null };
const FAILED = { problem: "failed" };
const SIGNED_OUT = { problem: "signed_out" };

describe.skipIf(!testDatabaseUrl)("name-removal criterion 4", () => {
  useTestDatabase();
  setUpSignInWorld();
  let ana: Browser;
  let bia: Browser;
  beforeEach(async () => {
    [ana, bia] = await enterAll();
    await addNames(ana, "Pelé\nZico");
    vi.mocked(revalidatePath).mockClear();
  });
  afterEach(releaseHolds);

  it.each<[string, () => unknown]>([
    ["no form at all", () => undefined],
    ["a value that is not a form", () => ({ name: "Zico" })],
    ["`name` missing", () => new FormData()],
    ["`name` repeated", () => removalOf("Zico", "Zico")],
    ["`name` as a file", () => removalOf(new Blob(["Zico"]))],
    ["an empty name", () => removalOf("")],
    ["a name of 81 characters", () => removalOf("a".repeat(81))],
  ])(
    "answers failed to a request with %s, removing nothing",
    async (_, request) => {
      useBrowser(ana);
      expect(await removeNameAction(request() as FormData)).toStrictEqual(
        FAILED,
      );
      expect(await storedNames()).toEqual(["Pelé", "Zico"]);
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(nameLogs().at(-1)).toMatchObject({
        event: "names_remove_refused",
        reason: "bad_request",
      });
    },
  );

  it("removes a name of 80 characters, counted in code points", async () => {
    // Two UTF-16 units each.
    const longest = "\u{1d400}".repeat(80);
    await addNames(ana, longest);
    expect(await removeName(ana, longest)).toStrictEqual(REMOVED);
    expect(await storedNames()).toEqual(["Pelé", "Zico"]);
  });

  it.each<[string, () => Browser]>([
    ["someone not signed in", () => new Map()],
    [
      "a friend removed from the list",
      () => {
        vi.stubEnv(
          "ALLOWED_EMAILS",
          LIST.replace(FRIENDS[1], "eva@example.com"),
        );
        return bia;
      },
    ],
  ])(
    "answers signed_out to %s, removing nothing, whatever is sent",
    async (_, visitor) => {
      const browser = visitor();
      expect(await removeName(browser, "Zico")).toStrictEqual(SIGNED_OUT);
      useBrowser(browser);
      expect(await removeNameAction(new FormData())).toStrictEqual(SIGNED_OUT);
      expect(await storedNames()).toEqual(["Pelé", "Zico"]);
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  // The last one is the same letters as "Pelé", with the accent apart.
  it.each(["Pele", "PELÉ", " Pelé ", "Pel%", "Pele\u0301"])(
    "answers null to %j and removes nothing: only the exact spelling is the name",
    async (spelling) => {
      expect(await removeName(ana, spelling)).toStrictEqual(REMOVED);
      expect(await storedNames()).toEqual(["Pelé", "Zico"]);
    },
  );

  it("does not remove the `Pelé` registered in place of the `Pele` an old page shows", async () => {
    await removeName(ana, "Pelé");
    await addNames(ana, "Pele");
    await removeName(ana, "Pele");
    await addNames(bia, "Pelé");
    expect(await removeName(ana, "Pele")).toStrictEqual(REMOVED);
    expect(await storedNames()).toEqual(["Pelé", "Zico"]);
  });

  describe("requests that cross", () => {
    beforeEach(async () => {
      await addNames(ana, "Pelle");
      await holdEach("AFTER", "DELETE ON famous_names");
      vi.mocked(console.info).mockClear();
    });

    it("answers null to both removals of one name at once", async () => {
      expect(
        await inOrder(
          () => removeName(ana, "Pelle"),
          () => removeName(bia, "Pelle"),
        ),
      ).toStrictEqual([REMOVED, REMOVED]);
      expect(await storedNames()).toEqual(["Pelé", "Zico"]);
      expect(nameLogs().map((line) => line.removed)).toEqual([1, 0]);
    });

    it("answers added 1 to Bia, who registers the name while Ana's removal of it is not committed", async () => {
      expect(
        await inOrder(
          () => removeName(ana, "Pelle"),
          () => addNames(bia, "Pelle"),
        ),
      ).toStrictEqual([
        REMOVED,
        { problem: null, added: 1, repeated: [], invalid: [] },
      ]);
      expect(await storedNames()).toContain("Pelle");
      expect(await getDb().famousName.count()).toBe(3);
    });
  });
});
