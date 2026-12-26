// Criterion 1 of docs/features/name-register.md: the way in from `/`, and who
// opens `/names`. The real sign-in, check, pages and database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findNames } from "@/lib/db/names";
import { messages } from "@/lib/messages/messages";
import { enter, enterAll, load } from "@/testing/draftPage.harness";
import { draftOf2027, picks } from "@/testing/draftPick.harness";
import type { Browser } from "@/testing/friendRecords.harness";
import {
  FRIENDS,
  LIST,
  redirectOf,
  setUpSignInWorld,
} from "@/testing/googleSignIn.harness";
import {
  addNames,
  nameLogs,
  openNames,
  withoutTable,
} from "@/testing/names.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { metadata } from "./names/page";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: vi.fn() }),
}));
// The real queries, counted.
vi.mock("@/lib/db/names", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/names")>();
  return { ...actual, findNames: vi.fn(actual.findNames) };
});

const [, BIA] = FRIENDS;
const TITLE = "Nomes de famosos";
const UNAVAILABLE = messages.signedIn.unavailable;

/** Exactly one way in, before "Sair", and after all else on the page. */
function expectWayIn(html: string) {
  expect(html.match(/href="\/names"/g)).toHaveLength(1);
  const link = new RegExp(
    `<a [^>]*href="/names"[^>]*><svg.*?</svg>${TITLE}</a>`,
  );
  const [found] = link.exec(html)!;
  const after = html.slice(html.indexOf(found) + found.length);
  expect(after).toContain("Sair</button>");
  // Nothing of the draft section follows it.
  expect(after).not.toContain("<h2");
  expect(after).not.toContain("<li");
}

describe.skipIf(!testDatabaseUrl)("name-register criterion 1", () => {
  useTestDatabase();
  setUpSignInWorld();
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
    vi.mocked(findNames).mockClear();
  });

  describe("the way in on `/`", () => {
    it("is there for a friend while someone is missing", async () => {
      expectWayIn(await load(await enter("Ana")));
    });

    it("is there for each of the four while the draft can be started", async () => {
      for (const browser of await enterAll()) {
        expectWayIn(await load(browser));
      }
    });

    it("is there for each of the four with an order, and then with picks", async () => {
      const { friends, draft } = await draftOf2027();
      for (const browser of Object.values(friends)) {
        expectWayIn(await load(browser));
      }
      await picks(friends, draft, ["Elis"]);
      for (const browser of Object.values(friends)) {
        expectWayIn(await load(browser));
      }
    });

    it("is not on the signed-out page", async () => {
      const html = await load(new Map());
      expect(html).toContain(messages.signIn.button);
      expect(html).not.toContain("/names");
      expect(html).not.toContain(TITLE);
    });

    it.each(["users", "seasons"] as const)(
      "is not on the unavailable view, when %s cannot be read",
      async (table) => {
        const ana = await enter("Ana");
        const html = await withoutTable(table, () => load(ana));
        expect(html).toContain(UNAVAILABLE);
        expect(html).not.toContain("/names");
        expect(html).not.toContain(TITLE);
      },
    );
  });

  describe("who opens `/names`", () => {
    let browsers: Browser[];
    beforeEach(async () => {
      browsers = await enterAll();
      await addNames(browsers[0], "Zilda Teste");
      vi.mocked(findNames).mockClear();
    });

    it("shows each of the four the same names", async () => {
      for (const browser of browsers) {
        expect(await openNames(browser)).toContain("<li>Zilda Teste</li>");
      }
      expect(metadata.title).toBe(`${TITLE} · subiualombet`);
    });

    it("sends someone not signed in to `/`, with no query for names", async () => {
      const to = await redirectOf(async () => {
        await openNames(new Map());
      });
      expect(to).toBe("/");
      expect(findNames).not.toHaveBeenCalled();
    });

    it("sends a friend removed from the list to `/`, with no query, keeping the names", async () => {
      vi.stubEnv("ALLOWED_EMAILS", LIST.replace(BIA, "eva@example.com"));
      const to = await redirectOf(async () => {
        await openNames(browsers[1]);
      });
      expect(to).toBe("/");
      expect(findNames).not.toHaveBeenCalled();
      expect(await openNames(browsers[0])).toContain("<li>Zilda Teste</li>");
    });

    it("shows the unavailable view, with no query for names, when the friend's record cannot be read", async () => {
      const html = await withoutTable("users", () => openNames(browsers[0]));
      expect(html).toContain(UNAVAILABLE);
      expect(html).not.toContain("<textarea");
      expect(findNames).not.toHaveBeenCalled();
    });

    it("shows the unavailable view and logs names_read_failed when the names cannot be read, while `/` works", async () => {
      const [html, home] = await withoutTable("famous_names", async () => [
        await openNames(browsers[0]),
        await load(browsers[0]),
      ]);
      expect(html).toContain(UNAVAILABLE);
      expect(html).not.toContain("<textarea");
      expect(html).not.toContain("/names");
      expect(home).not.toContain(UNAVAILABLE);
      expectWayIn(home);
      expect(nameLogs().filter((l) => l.level === "error")).toStrictEqual([
        { level: "error", event: "names_read_failed", code: "P2021" },
      ]);
    });
  });
});
