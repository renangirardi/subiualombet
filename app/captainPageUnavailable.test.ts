// Criterion 1 of docs/features/captain-choice.md when the friend cannot be
// read: the unavailable view, and no query for a draft.
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { findCaptainSeason } from "@/lib/db/captains";
import { findSeasons } from "@/lib/db/seasons";
import SeasonPage from "./seasons/[year]/page";

vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/seasons", () => ({ findSeasons: vi.fn() }));
vi.mock("@/lib/db/captains", () => ({ findCaptainSeason: vi.fn() }));

const UNAVAILABLE = "Não foi possível carregar o jogo. Tente novamente.";

afterEach(() => vi.clearAllMocks());

const page = async (year: string) =>
  renderToStaticMarkup(await SeasonPage({ params: Promise.resolve({ year }) }));

describe("captain-choice criterion 1: the friend cannot be read", () => {
  it.each(["2027", "abc"])(
    "shows the unavailable view for %s, asking for no draft",
    async (year) => {
      vi.mocked(getSignedInFriend).mockRejectedValue(
        new FriendRecordUnavailableError(),
      );
      const html = await page(year);
      expect(html).toContain(UNAVAILABLE);
      expect(html).not.toContain("Capitães");
      expect(findSeasons).not.toHaveBeenCalled();
      expect(findCaptainSeason).not.toHaveBeenCalled();
    },
  );

  it("does not turn another failure of the access check into the view", async () => {
    vi.mocked(getSignedInFriend).mockRejectedValue(new Error("a defect"));
    await expect(page("2027")).rejects.toThrow("a defect");
  });
});
