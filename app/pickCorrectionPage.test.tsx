// The draft's page wires the correction to its server action
// (docs/features/pick-correction.md). The access check, the query and the
// action are fake; pickCorrection*.db.test.ts use the real ones.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { findSeasons } from "@/lib/db/seasons";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import { register, useFakeNames } from "@/testing/pickList.harness";
import { correctAction, pickAction } from "./draftActions";
import DraftPage from "./seasons/[year]/draft/page";

vi.mock("./authActions", () => ({ signOutAction: vi.fn() }));
vi.mock("./draftActions", () => ({
  correctAction: vi.fn(),
  pickAction: vi.fn(),
}));
vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/seasons", () => ({ findSeasons: vi.fn() }));

const season = {
  year: 2027,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  players: ["Caio", "Ana", "Duda", "Bia"].map((name, index) => ({
    position: index + 1,
    user: { name, imageUrl: null, email: `${name}@example.com` },
  })),
  picks: [{ number: 1, name: "Pele", normalizedName: "pele" }],
  extraRounds: [],
} as unknown as Awaited<ReturnType<typeof findSeasons>>[number];

const signedIn = (name: string) =>
  vi.mocked(getSignedInFriend).mockResolvedValue({
    id: "user-1",
    email: `${name}@example.com`,
    name,
    imageUrl: null,
    listPosition: 0,
  });

beforeEach(() => {
  vi.stubEnv("ALLOWED_EMAILS", "");
  vi.mocked(findSeasons).mockResolvedValue([season]);
  vi.mocked(correctAction).mockResolvedValue({ problem: null });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

const open = async () =>
  render(await DraftPage({ params: Promise.resolve({ year: "2027" }) }));

describe("pick-correction: the draft's page", () => {
  useFakeDialog();
  useFakeNames();

  it("sends a correction to correctAction, and no pick", async () => {
    signedIn("Caio");
    const { container } = await open();
    register("Pelé");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Corrigir Pele" }));
    });
    await expectNoA11yViolations(container);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Pelé" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Salvar correção" }));
    });
    expect(correctAction).toHaveBeenCalledTimes(1);
    expect(pickAction).not.toHaveBeenCalled();
  });

  it("has no button for a friend who did not pick the name", async () => {
    signedIn("Ana");
    await open();
    expect(screen.queryByRole("button", { name: /^Corrigir/ })).toBeNull();
  });
});
