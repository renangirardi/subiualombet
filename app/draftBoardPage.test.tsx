// The board's page as a browser shows it (docs/features/draft-board.md):
// criterion 6, the look of `/`, and the unavailable view of criterion 5. The
// access check and the query are fake; draftBoard*.db.test.ts use real ones.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CemeteryScene } from "@/components/art/CemeteryScene";
import look from "@/components/auth/authViews.module.css";
import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { findSeasons } from "@/lib/db/seasons";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { signOutAction } from "./authActions";
import DraftPage, { metadata } from "./seasons/[year]/draft/page";

vi.mock("./authActions", () => ({ signOutAction: vi.fn() }));
vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/seasons", () => ({ findSeasons: vi.fn() }));

const season = {
  year: 2027,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  players: ["Caio", "Ana", "Duda", "Bia"].map((name, index) => ({
    position: index + 1,
    user: { name, imageUrl: null, email: `${name}@example.com` },
  })),
  picks: [],
  extraRounds: [],
} as unknown as Awaited<ReturnType<typeof findSeasons>>[number];

beforeEach(() => {
  vi.stubEnv("ALLOWED_EMAILS", "");
  vi.mocked(getSignedInFriend).mockResolvedValue({
    id: "user-1",
    email: "ana@example.com",
    name: "Ana",
    imageUrl: null,
    listPosition: 0,
  });
  vi.mocked(findSeasons).mockImplementation(
    (years) =>
      Promise.resolve(years.includes(2027) ? [season] : []) as ReturnType<
        typeof findSeasons
      >,
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const open = async (year: string) =>
  render(await DraftPage({ params: Promise.resolve({ year }) }));

const VIEWS = [
  ["the board", "2027", "Draft de 2027"],
  ['"no draft" of a year', "2028", "Draft de 2028"],
  ['"no draft" of a wrong address', "abc", "Draft"],
];

describe("draft-board criterion 6: usable", () => {
  it.each(VIEWS)(
    "has one level 1 heading, in one main, with no violation: %s",
    async (_, year, heading) => {
      const { container } = await open(year);
      const headings = screen.getAllByRole("heading", { level: 1 });
      expect(headings.map((each) => each.textContent)).toEqual([heading]);
      expect(screen.getByRole("main").contains(headings[0])).toBe(true);
      await expectNoA11yViolations(container);
    },
  );

  it.each(VIEWS)(
    "has the look of `/`, the drawing at the foot: %s",
    async (_, year) => {
      const drawing = render(<CemeteryScene />);
      const scene = drawing.container.innerHTML;
      drawing.unmount();
      await open(year);
      const main = screen.getByRole("main");
      expect(main.className).toBe(look.view);
      expect(main.lastElementChild!.outerHTML).toBe(scene);
    },
  );

  it("names the browser tab the same for every address", () => {
    expect(metadata.title).toBe("Draft · subiualombet");
  });
});

describe("draft-board criterion 5: without a database", () => {
  it.each([
    [
      "the friend",
      () =>
        vi
          .mocked(getSignedInFriend)
          .mockRejectedValue(new FriendRecordUnavailableError()),
    ],
    [
      "the draft",
      () => vi.mocked(findSeasons).mockRejectedValue(new Error("down")),
    ],
  ])(
    'shows the unavailable view, with "Sair" working, when %s cannot be read',
    async (_, breakIt) => {
      breakIt();
      await open("2027");
      expect(screen.getByRole("alert").textContent).toBe(
        "Não foi possível carregar o jogo. Tente novamente.",
      );
      expect(screen.getByRole("heading").textContent).toBe("subiualombet");
      expect(screen.queryByRole("list")).toBeNull();
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Sair" }));
      });
      expect(signOutAction).toHaveBeenCalledTimes(1);
    },
  );
});
