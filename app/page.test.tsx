import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import HomePage from "./page";

const check = vi.hoisted(() => vi.fn());
const actions = vi.hoisted(() => ({
  signInAction: vi.fn(async () => {}),
  signOutAction: vi.fn(async () => {}),
}));
vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: check }));
vi.mock("./authActions", () => actions);

async function renderPage(error?: string) {
  const searchParams = Promise.resolve({ error });
  return render(await HomePage({ searchParams }));
}

afterEach(() => {
  check.mockReset();
  vi.clearAllMocks();
});

describe("HomePage", () => {
  it("has a heading and no accessibility violation", async () => {
    const { container } = await renderPage("not_on_list");
    expect(screen.getByRole("heading", { level: 1 })).toBeDefined();
    expect(screen.getByRole("alert")).toBeDefined();
    await expectNoA11yViolations(container);
  });

  it("greets a signed-in friend and shows no message", async () => {
    check.mockResolvedValue({ email: "a@example.com", name: "Ana" });
    const { container } = await renderPage("not_on_list");
    expect(screen.getByRole("heading").textContent).toContain("Ana");
    expect(screen.queryByRole("alert")).toBeNull();
    await expectNoA11yViolations(container);
  });

  it.each([
    ["signed out", null, "signInAction"],
    ["signed in", { email: "a@example.com", name: "Ana" }, "signOutAction"],
  ] as const)(
    "%s: the button runs its own action",
    async (_, friend, action) => {
      check.mockResolvedValue(friend);
      await renderPage();
      fireEvent.click(screen.getByRole("button"));
      await waitFor(() => expect(actions[action]).toHaveBeenCalledOnce());
    },
  );
});
