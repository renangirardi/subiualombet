// Criterion 6 of docs/features/name-register.md and its edge case "Logs": what
// reaches the browser and the log, failures of the database included.
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { enterAll, load } from "@/testing/draftPage.harness";
import type { Browser } from "@/testing/friendRecords.harness";
import { logged, setUpSignInWorld } from "@/testing/googleSignIn.harness";
import {
  addNames,
  nameLogs,
  namesPage,
  openNames,
  storedNames,
  withoutTable,
} from "@/testing/names.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import HomePage from "./page";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: vi.fn() }),
}));

// Its normalized form, "zelia exemplo", differs from it.
const FIRST = "Zélia Exemplo";
const BROKEN = "Quebra Teste";
const sql = (text: string) => getDb().$executeRawUnsafe(text);

/** Makes the insert fail at one row, after the rows before it went in. */
async function failAt(normalizedName: string) {
  await sql(`CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'refused %', NEW.name; END $$`);
  await sql(`CREATE TRIGGER refuse BEFORE INSERT ON famous_names FOR EACH ROW
    WHEN (NEW.normalized_name = '${normalizedName}')
    EXECUTE FUNCTION refuse()`);
}

describe.skipIf(!testDatabaseUrl)("name-register criterion 6", () => {
  useTestDatabase();
  setUpSignInWorld();
  let ana: Browser;
  beforeEach(async () => {
    [ana] = await enterAll();
    vi.mocked(revalidatePath).mockClear();
  });
  afterEach(async () => {
    await sql("DROP TRIGGER IF EXISTS refuse ON famous_names");
    await sql("DROP FUNCTION IF EXISTS refuse()");
  });

  async function recordIds() {
    const rows = [
      ...(await getDb().user.findMany()),
      ...(await getDb().famousName.findMany()),
    ];
    return rows.map((row) => row.id);
  }

  function expectPrivate(text: string, ids: string[]) {
    expect(text).not.toContain("@");
    expect(text).not.toContain("normalized");
    expect(text).not.toContain("zelia exemplo");
    for (const id of ids) expect(text).not.toContain(id);
  }

  it("sends for `/names`, markup and props, no email, record id or normalized name", async () => {
    await addNames(ana, FIRST);
    const ids = await recordIds();
    expect(ids).toHaveLength(5);
    const tree = await namesPage(ana);
    const sent = (await openNames(ana)) + JSON.stringify(tree);
    expect(sent).toContain(`"names":["${FIRST}"]`);
    expectPrivate(sent, ids);
  });

  it("sends for `/` no registered name", async () => {
    await addNames(ana, FIRST);
    const tree = await HomePage({ searchParams: Promise.resolve({}) });
    const sent = (await load(ana)) + JSON.stringify(tree);
    expect(sent).toContain('href="/names"');
    expect(sent).not.toContain(FIRST);
    expectPrivate(sent, await recordIds());
  });

  it("answers an addition and a repeat with counts and the friend's own text alone", async () => {
    const answers = [
      await addNames(ana, FIRST),
      await addNames(ana, FIRST),
      await addNames(new Map(), FIRST),
    ];
    expect(answers).toStrictEqual([
      { problem: null, added: 1, repeated: [], invalid: [] },
      { problem: null, added: 0, repeated: [FIRST], invalid: [] },
      { problem: "signed_out" },
    ]);
    expectPrivate(JSON.stringify(answers), await recordIds());
  });

  it("logs names_added with the friend's id and the three counts, and no name", async () => {
    const id = (
      await getDb().user.findFirstOrThrow({
        where: { email: "ana@example.com" },
      })
    ).id;
    logged.length = 0;
    await addNames(ana, `${FIRST}\n${FIRST}\n...`);
    await addNames(ana, FIRST);
    const line = { level: "info", event: "names_added", userId: id };
    expect(nameLogs()).toStrictEqual([
      { ...line, added: 1, repeated: 1, invalid: 1 },
      { ...line, added: 0, repeated: 1, invalid: 0 },
    ]);
    const all = logged.join("\n");
    for (const text of ["Zélia", "zelia", "...", "'Ana'"]) {
      expect(all).not.toContain(text);
    }
  });

  it("stores nothing of a sending whose statement fails, and logs no name", async () => {
    await addNames(ana, FIRST);
    await failAt("quebra teste");
    vi.mocked(revalidatePath).mockClear();
    logged.length = 0;
    // Sorted by the normalized name, "ana teste" goes in before the failure.
    const answer = await addNames(ana, `Ana Teste\n${BROKEN}\nZeca Teste`);
    expect(answer).toStrictEqual({ problem: "failed" });
    expect(await storedNames()).toEqual([FIRST]);
    expect(revalidatePath).not.toHaveBeenCalled();
    const failures = nameLogs().filter((l) => l.event === "names_add_failed");
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({
      level: "error",
      userId: expect.any(String),
    });
    const all = logged.join("\n");
    for (const text of ["Teste", "teste"]) expect(all).not.toContain(text);
  });

  it("answers failed and logs the code with the friend's id when the table is gone", async () => {
    const answer = await withoutTable("famous_names", () =>
      addNames(ana, FIRST),
    );
    expect(answer).toStrictEqual({ problem: "failed" });
    expect(nameLogs()).toStrictEqual([
      {
        level: "error",
        event: "names_add_failed",
        code: "P2021",
        userId: expect.any(String),
      },
    ]);
  });

  it("answers failed and logs no id when the friend cannot be checked", async () => {
    const answer = await withoutTable("users", () => addNames(ana, FIRST));
    expect(answer).toStrictEqual({ problem: "failed" });
    expect(await storedNames()).toEqual([]);
    const lines = nameLogs();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ event: "names_add_failed" });
    expect(lines[0]).not.toHaveProperty("userId");
  });
});
