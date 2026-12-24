// The edge cases of docs/features/draft-order.md in which the database fails:
// the page, the start and what each of them logs.
import { revalidatePath } from "next/cache";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { findFriends, findSeasons } from "@/lib/db/seasons";
import { startDraftAction } from "./draftActions";
import HomePage from "./page";
import { readDraftState } from "./readDraftState";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/seasons", () => ({
  findSeasons: vi.fn(),
  findFriends: vi.fn(),
  createSeason: vi.fn(),
}));

const UNAVAILABLE = "Não foi possível carregar o jogo. Tente novamente.";
// An error's own text can quote an address, so none of it may be logged.
const missingTable = Object.assign(new Error("no table for ana@example.com"), {
  code: "P2021",
});
const logged: string[] = [];

beforeEach(() => {
  logged.length = 0;
  vi.stubEnv("ALLOWED_EMAILS", "");
  vi.mocked(getSignedInFriend).mockResolvedValue({
    id: "user-1",
    email: "ana@example.com",
    name: "Ana",
    imageUrl: null,
    listPosition: 0,
  });
  vi.mocked(findSeasons).mockResolvedValue([]);
  vi.mocked(findFriends).mockResolvedValue([]);
  for (const level of ["info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((line: string) => {
      logged.push(line);
    });
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

async function page(): Promise<string> {
  const searchParams = Promise.resolve({});
  return renderToStaticMarkup(await HomePage({ searchParams }));
}

function form(year: string): FormData {
  const data = new FormData();
  data.set("year", year);
  return data;
}

describe("draft-order: the draft cannot be read", () => {
  it.each([
    ["the seasons", findSeasons],
    ["the friends", findFriends],
  ])("is unavailable when %s cannot be read", async (_, query) => {
    vi.mocked(query).mockRejectedValue(missingTable);
    expect(await readDraftState()).toBe("unavailable");
    expect(logged.map((line) => JSON.parse(line))).toEqual([
      { level: "error", event: "draft_read_failed", code: "P2021" },
    ]);
  });

  it("shows the unavailable page, though the friend could be read", async () => {
    vi.mocked(findSeasons).mockRejectedValue(missingTable);
    const html = await page();
    expect(html).toContain(UNAVAILABLE);
    expect(html).toContain("Sair</button>");
    expect(html).not.toContain("Sorteio da ordem");
    expect(html).not.toContain("@");
  });

  it("reads no draft for someone not signed in", async () => {
    vi.mocked(getSignedInFriend).mockResolvedValue(null);
    await page();
    expect(findSeasons).not.toHaveBeenCalled();
    expect(findFriends).not.toHaveBeenCalled();
  });
});

describe("draft-order: the database fails while starting", () => {
  it("answers failed, keeps the page, and logs ids and the year only", async () => {
    vi.mocked(findSeasons).mockRejectedValue(missingTable);
    expect(await startDraftAction(form("2026"))).toStrictEqual({
      failed: true,
    });
    // Revalidating would replace the message with the unavailable page.
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(logged.map((line) => JSON.parse(line))).toEqual([
      {
        level: "error",
        event: "draft_start_failed",
        code: "P2021",
        userId: "user-1",
        year: 2026,
      },
    ]);
  });

  it("answers failed when even the friend cannot be checked", async () => {
    vi.mocked(getSignedInFriend).mockRejectedValue(new Error("down"));
    expect(await startDraftAction(form("x"))).toEqual({ failed: true });
    expect(logged.map((line) => JSON.parse(line))).toEqual([
      { level: "error", event: "draft_start_failed" },
    ]);
  });
});
