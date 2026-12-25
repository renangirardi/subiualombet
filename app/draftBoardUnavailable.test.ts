// Criterion 5 of docs/features/draft-board.md when something fails: what is
// logged, what is never asked, and what is not taken for a failure.
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { findSeasons } from "@/lib/db/seasons";
import DraftPage from "./seasons/[year]/draft/page";

vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/seasons", () => ({ findSeasons: vi.fn() }));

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
  for (const level of ["log", "info", "warn", "error", "debug"] as const) {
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

const page = async (year: string) =>
  renderToStaticMarkup(await DraftPage({ params: Promise.resolve({ year }) }));

describe("draft-board criterion 5: the draft cannot be read", () => {
  it("shows the unavailable view and logs draft_read_failed with the code only", async () => {
    vi.mocked(findSeasons).mockRejectedValue(missingTable);
    const html = await page("2027");
    expect(html).toContain(UNAVAILABLE);
    expect(html).toContain("Sair</button>");
    expect(html).not.toContain("Draft de 2027");
    expect(html).not.toContain("@");
    expect(logged.map((line) => JSON.parse(line))).toEqual([
      { level: "error", event: "draft_read_failed", code: "P2021" },
    ]);
  });

  it("asks for no draft when the friend cannot be read", async () => {
    vi.mocked(getSignedInFriend).mockRejectedValue(
      new FriendRecordUnavailableError(),
    );
    for (const year of ["2027", "abc"]) {
      expect(await page(year)).toContain(UNAVAILABLE);
    }
    expect(findSeasons).not.toHaveBeenCalled();
  });

  it("does not turn another failure of the access check into the view", async () => {
    vi.mocked(getSignedInFriend).mockRejectedValue(new Error("a defect"));
    await expect(page("2027")).rejects.toThrow("a defect");
    expect(findSeasons).not.toHaveBeenCalled();
  });

  it("redirects a stranger even while drafts cannot be read", async () => {
    vi.mocked(getSignedInFriend).mockResolvedValue(null);
    vi.mocked(findSeasons).mockRejectedValue(missingTable);
    await expect(page("2027")).rejects.toMatchObject({
      digest: expect.stringMatching(/^NEXT_REDIRECT;[a-z]+;\/;/),
    });
    expect(findSeasons).not.toHaveBeenCalled();
    expect(logged).toEqual([]);
  });

  it("asks for no draft and logs nothing for an address with no year", async () => {
    await page("abc");
    expect(findSeasons).not.toHaveBeenCalled();
    expect(logged).toEqual([]);
  });
});
