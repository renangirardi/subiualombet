import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { messages } from "@/lib/messages/messages";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import HomePage from "./page";

const check = vi.hoisted(() => vi.fn());
const actions = vi.hoisted(() => ({
  signInAction: vi.fn(async () => {}),
  signOutAction: vi.fn(async () => {}),
}));
vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: check }));
vi.mock("./authActions", () => actions);
vi.mock("./readDraftState", () => import("@/testing/fakeReadDraftState"));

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
    check.mockResolvedValue({
      email: "a@example.com",
      name: "Ana",
      listPosition: 0,
    });
    const { container } = await renderPage("not_on_list");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
      "Ana",
    );
    expect(screen.queryByRole("alert")).toBeNull();
    await expectNoA11yViolations(container);
  });

  it.each([
    ["signed out", null, "signInAction"],
    [
      "signed in",
      { email: "a@example.com", name: "Ana", listPosition: 0 },
      "signOutAction",
    ],
  ] as const)(
    "%s: the button runs its own action",
    async (_, friend, action) => {
      check.mockResolvedValue(friend);
      await renderPage();
      fireEvent.click(screen.getByRole("button"));
      await waitFor(() => expect(actions[action]).toHaveBeenCalledOnce());
    },
  );

  const PHOTO = "https://example.com/a.png";
  const withPhoto = { name: "Ana", imageUrl: PHOTO, listPosition: 0 };

  it("criterion 7: one decorative photo beside the greeting, sent no referrer", async () => {
    check.mockResolvedValue(withPhoto);
    const { container } = await renderPage();
    const images = container.querySelectorAll("img");
    expect(images).toHaveLength(1);
    expect(images[0].getAttribute("src")).toBe(PHOTO);
    expect(images[0].getAttribute("alt")).toBe("");
    expect(images[0].getAttribute("referrerpolicy")).toBe("no-referrer");
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe(messages.signedIn.greeting("Ana"));
    expect(images[0].parentElement).toBe(heading.parentElement);
    expect(screen.queryByRole("img")).toBeNull();
    await expectNoA11yViolations(container);
  });

  // What the stand-in for the draft state puts before the sign-out.
  const { heading, waiting, joined, missing } = messages.draft;
  const DRAFT_TEXT = `${heading}${waiting}${joined}Ana${missing(3)}`;

  function expectSubstituteForPhoto(container: HTMLElement) {
    expect(container.querySelector("img")).toBeNull();
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe(messages.signedIn.greeting("Ana"));
    expect(heading.parentElement?.children).toHaveLength(2);
    expect(screen.getByRole("main").textContent).toBe(
      `A${messages.signedIn.greeting("Ana")}${DRAFT_TEXT}${messages.names.title}${messages.signedIn.signOut}`,
    );
    expect(screen.getByRole("button").textContent).toBe(
      messages.signedIn.signOut,
    );
  }

  it("friend-avatar criterion 1: a substitute, and no image, without a photo", async () => {
    check.mockResolvedValue({ name: "Ana", imageUrl: null, listPosition: 0 });
    const { container } = await renderPage();
    expectSubstituteForPhoto(container);
    await expectNoA11yViolations(container);
  });

  it("friend-avatar criterion 1: a photo that fails to load is substituted", async () => {
    check.mockResolvedValue(withPhoto);
    const { container } = await renderPage();
    fireEvent.error(container.querySelector("img")!);
    expectSubstituteForPhoto(container);
  });

  it("criterion 6: the unavailable message has a sign-out that works", async () => {
    check.mockRejectedValue(new FriendRecordUnavailableError());
    const { container } = await renderPage("not_on_list");
    expect(screen.getByRole("alert").textContent).toBe(
      messages.signedIn.unavailable,
    );
    expect(container.querySelector("img")).toBeNull();
    await expectNoA11yViolations(container);
    fireEvent.click(
      screen.getByRole("button", { name: messages.signedIn.signOut }),
    );
    await waitFor(() => expect(actions.signOutAction).toHaveBeenCalledOnce());
    expect(actions.signInAction).not.toHaveBeenCalled();
  });

  it("does not pass an unexpected failure off as unavailable", async () => {
    check.mockRejectedValue(new Error("boom"));
    await expect(renderPage()).rejects.toThrow("boom");
  });
});
