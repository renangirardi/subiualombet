// Criteria 1, 4 and 5 of docs/features/friend-avatar.md on the signed-in `/`.
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import styles from "@/components/art/FriendAvatar.module.css";
import { messages } from "@/lib/messages/messages";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import HomePage from "./page";

const check = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: check }));
vi.mock("./authActions", () => ({
  signInAction: async () => {},
  signOutAction: async () => {},
}));
vi.mock("./readDraftState", () => import("@/testing/fakeReadDraftState"));

const PHOTO = "https://example.com/a.png";
const EMAIL = "ana.souza@example.com";

async function signedIn(name: string, imageUrl: string | null) {
  check.mockResolvedValue({
    id: "friend-id-1",
    email: EMAIL,
    name,
    imageUrl,
    listPosition: 1,
  });
  const searchParams = Promise.resolve({});
  return render(await HomePage({ searchParams }));
}

afterEach(() => check.mockReset());

// Each form of the picture, and the text it adds to the page.
const forms = [
  ["a photo", "Ana Souza", PHOTO, ""],
  ["initials", "Ana Souza", null, "AS"],
  ["the ghost", "", null, ""],
] as const;

describe("friend-avatar on the signed-in page", () => {
  it("criterion 1: one substitute, before the greeting, in the same parent", async () => {
    const { container } = await signedIn("Ana Souza", null);
    const found = container.getElementsByClassName(styles.substitute);
    expect(found).toHaveLength(1);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(found[0].nextElementSibling).toBe(heading);
    expect(found[0].classList.contains(styles.success)).toBe(true);
    expect(container.querySelector("img")).toBeNull();
  });

  it("criterion 1: a failed photo gives way to the substitute in its place", async () => {
    const { container } = await signedIn("Ana Souza", PHOTO);
    expect(container.getElementsByClassName(styles.substitute)).toHaveLength(0);
    fireEvent.error(container.querySelector("img")!);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.previousElementSibling?.textContent).toBe("AS");
    expect(heading.parentElement!.children).toHaveLength(2);
  });

  describe.each(forms)("with %s", (_, name, photo, text) => {
    it("criterion 4: passes the accessibility checks", async () => {
      const { container } = await signedIn(name, photo);
      await expectNoA11yViolations(container);
    });

    it("criterion 4: adds nothing to read or to focus beside the greeting", async () => {
      await signedIn(name, photo);
      const heading = screen.getByRole("heading", { level: 1 });
      const picture = heading.previousElementSibling!;
      expect(picture.textContent).toBe(text);
      // A photo is decorative by its empty text; a substitute is hidden.
      expect(picture.getAttribute(photo ? "alt" : "aria-hidden")).toBe(
        photo ? "" : "true",
      );
      expect(picture.matches("[title], [aria-label], [tabindex]")).toBe(false);
      expect(picture.querySelector("[tabindex], title")).toBeNull();
      expect(heading.textContent).toBe(messages.signedIn.greeting(name));
    });

    it("criterion 5: holds no email and no id", async () => {
      const { container } = await signedIn(name, photo);
      expect(container.innerHTML).not.toContain("@");
      expect(container.innerHTML).not.toContain("friend-id-1");
    });
  });
});
