// Criterion 2 of docs/features/live-home.md: the signed-out page and the
// unavailable page never ask; the signed-in one does.
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { readDraftState } from "./readDraftState";
import HomePage from "./page";

vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("./readDraftState", () => ({ readDraftState: vi.fn() }));
vi.mock("./authActions", () => ({
  signInAction: vi.fn(),
  signOutAction: vi.fn(),
  testSignInAction: vi.fn(),
}));

const fetched = vi.fn(() => new Promise<never>(() => {}));
const friend = {
  id: "user-1",
  email: "ana@example.com",
  name: "Ana",
  imageUrl: null,
  listPosition: 0,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetched);
  vi.mocked(getSignedInFriend).mockResolvedValue(friend);
  vi.mocked(readDraftState).mockResolvedValue({
    order: null,
    start: { kind: "waiting", names: ["Ana"], missing: 3 },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

/** Opens `/`, then lets an hour pass with a return to the tab. */
async function anHourOnHome() {
  const searchParams = Promise.resolve({});
  const view = render(await HomePage({ searchParams }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("online"));
  });
  return view;
}

describe("live-home criterion 2: the pages that never ask", () => {
  it.each([
    [
      "the signed-out page",
      () => vi.mocked(getSignedInFriend).mockResolvedValue(null),
    ],
    [
      "the page whose friend cannot be read",
      () =>
        vi
          .mocked(getSignedInFriend)
          .mockRejectedValue(new FriendRecordUnavailableError()),
    ],
    [
      "the page whose draft cannot be read",
      () => vi.mocked(readDraftState).mockResolvedValue("unavailable"),
    ],
  ])("makes no request from %s", async (_, arrange) => {
    arrange();
    const view = await anHourOnHome();
    expect(fetched).not.toHaveBeenCalled();
    expect(view.queryByRole("status")).toBeNull();
  });

  it("asks from the signed-in page", async () => {
    await anHourOnHome();
    expect(fetched).toHaveBeenCalled();
  });
});
