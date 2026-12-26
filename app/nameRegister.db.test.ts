// Criteria 2 and 3 of docs/features/name-register.md: adding names, what is
// then stored and listed, and the limits of one sending. The real sign-in,
// action, page and database.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { enterAll } from "@/testing/draftPage.harness";
import { useBrowser, type Browser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import {
  addNames,
  listed,
  nameLogs,
  openNames,
  sendingOf,
  storedNames,
  storedRows,
} from "@/testing/names.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { addNamesAction } from "./nameActions";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: vi.fn() }),
}));

const EXAMPLE = ["Pelé", "  zico ", "", "PELE", "...", "Gal  Costa"];
const added = (count: number, repeated: string[] = []) => ({
  problem: null,
  added: count,
  repeated,
  invalid: [],
});
const FAILED = { problem: "failed" };
const names = (count: number) =>
  Array.from({ length: count }, (_, index) => `Nome ${index}`);

describe.skipIf(!testDatabaseUrl)("name-register: the record", () => {
  useTestDatabase();
  setUpSignInWorld();
  let ana: Browser;
  let bia: Browser;
  beforeEach(async () => {
    [ana, bia] = await enterAll();
    vi.mocked(revalidatePath).mockClear();
  });

  describe("criterion 2: add and see", () => {
    it.each(["\n", "\r\n", "\r"])(
      "answers, stores and lists the worked example, with lines ending in %j",
      async (end) => {
        await addNames(ana, "Zico");
        expect(await addNames(ana, EXAMPLE.join(end))).toStrictEqual({
          problem: null,
          added: 2,
          repeated: ["zico", "PELE"],
          invalid: ["..."],
        });
        expect(
          (await storedRows()).map((row) => [row.name, row.normalizedName]),
        ).toEqual([
          ["Gal Costa", "gal costa"],
          ["Pelé", "pele"],
          ["Zico", "zico"],
        ]);
        expect(listed(await openNames(ana))).toEqual([
          "Gal Costa",
          "Pelé",
          "Zico",
        ]);
        expect(revalidatePath).toHaveBeenCalledWith("/names");
      },
    );

    it("shows Bia the names Ana added, in Portuguese order", async () => {
      await addNames(ana, "Erika\nEric\nÉrico");
      expect(listed(await openNames(bia))).toEqual(["Eric", "Érico", "Erika"]);
    });

    it("adds one name alone", async () => {
      expect(await addNames(ana, "Pelé")).toStrictEqual(added(1));
      expect(await storedNames()).toEqual(["Pelé"]);
    });

    it("keeps name, id and updated_at when anyone adds the name again in another spelling", async () => {
      await addNames(ana, "Pelé");
      const first = await storedRows();
      vi.setSystemTime(Date.now() + 60_000);
      for (const [browser, spelling] of [
        [ana, "Pelé"],
        [bia, "PELÉ"],
      ] as const) {
        expect(await addNames(browser, spelling)).toStrictEqual(
          added(0, [spelling]),
        );
      }
      expect(await storedRows()).toStrictEqual(first);
    });

    it("stores both `P. Silva` and `P Silva`", async () => {
      expect(await addNames(ana, "P. Silva\nP Silva")).toStrictEqual(added(2));
      expect((await storedNames()).sort()).toEqual(["P Silva", "P. Silva"]);
    });

    it("saves numbering, commas and markup as part of the name, and shows markup as text", async () => {
      const typed = "1. Pelé\nZico, Falcão\n<b>x</b>";
      expect(await addNames(ana, typed)).toStrictEqual(added(3));
      const html = await openNames(ana);
      expect(html).toContain("<li>&lt;b&gt;x&lt;/b&gt;</li>");
      expect(html).not.toContain("<b>");
    });
  });

  describe("criterion 3: limits", () => {
    it("saves 1,000 lines in one sending, blank lines not counted", async () => {
      const text = `\n \n${names(1000).join("\n\n")}\n\n`;
      expect(await addNames(ana, text)).toStrictEqual(added(1000));
      expect(await getDb().famousName.count()).toBe(1000);
    });

    it.each(["\n", "\r\n"])(
      "takes 100,000 characters and refuses 100,001, with lines ending in %j",
      async (end) => {
        // Each ending counts as one: 99,997 of them, then two letters.
        const text = `A${end.repeat(99_997)}bc`;
        expect(await addNames(ana, `${text}d`)).toStrictEqual(FAILED);
        expect(await storedNames()).toEqual([]);
        expect(await addNames(ana, text)).toStrictEqual(added(2));
      },
    );

    it("saves a name of 80 characters, counted as code points, and calls 81 invalid", async () => {
      // Two UTF-16 units each.
      const longest = "\u{1d400}".repeat(80);
      const over = "b".repeat(81);
      expect(await addNames(ana, `${longest}\n${over}`)).toStrictEqual({
        problem: null,
        added: 1,
        repeated: [],
        invalid: [over],
      });
      expect(await storedNames()).toEqual([longest]);
    });

    it("answers added 0 and logs it when no line is a valid name", async () => {
      expect(await addNames(ana, " ... \n!!")).toStrictEqual({
        problem: null,
        added: 0,
        repeated: [],
        invalid: [" ... ", "!!"],
      });
      expect(await storedNames()).toEqual([]);
      expect(nameLogs()).toMatchObject([
        { event: "names_added", added: 0, repeated: 0, invalid: 2 },
      ]);
    });

    it.each<[string, () => unknown]>([
      ["no form at all", () => undefined],
      ["a value that is not a form", () => ({ names: "Pelé" })],
      ["`names` missing", () => new FormData()],
      ["`names` repeated", () => sendingOf("Pelé", "Zico")],
      ["`names` as a file", () => sendingOf(new Blob(["Pelé"]))],
      ["1,001 lines", () => sendingOf(names(1001).join("\n"))],
      ["100,001 characters", () => sendingOf("a".repeat(100_001))],
      ["only blank lines", () => sendingOf(" \n\u200b\r\n\t")],
    ])(
      "answers failed to a request made by hand with %s, saving nothing",
      async (_, request) => {
        useBrowser(ana);
        const sent = request() as FormData;
        expect(await addNamesAction(sent)).toStrictEqual(FAILED);
        expect(await storedNames()).toEqual([]);
        expect(revalidatePath).not.toHaveBeenCalled();
        expect(nameLogs()).toStrictEqual([
          {
            level: "warn",
            event: "names_add_refused",
            userId: expect.any(String),
            reason: "bad_request",
          },
        ]);
      },
    );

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
      "answers signed_out to %s, saving and logging nothing, whatever is sent",
      async (_, visitor) => {
        const browser = visitor();
        expect(await addNames(browser, "Pelé")).toStrictEqual({
          problem: "signed_out",
        });
        useBrowser(browser);
        expect(await addNamesAction(new FormData())).toStrictEqual({
          problem: "signed_out",
        });
        expect(await storedNames()).toEqual([]);
        expect(nameLogs()).toEqual([]);
      },
    );

    it.each([
      ["an empty name", { name: "", normalizedName: "vazio" }],
      [
        "a name of 81 characters",
        { name: "a".repeat(81), normalizedName: "a" },
      ],
      [
        "a second equal normalized name",
        { name: "PELE", normalizedName: "pele" },
      ],
    ])("is refused %s by the database itself", async (_, data) => {
      await addNames(ana, "Pelé");
      await expect(getDb().famousName.create({ data })).rejects.toThrow();
      expect(await storedNames()).toEqual(["Pelé"]);
    });
  });
});
