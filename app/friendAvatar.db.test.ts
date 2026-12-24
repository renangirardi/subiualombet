// Criteria 3 and 5 of docs/features/friend-avatar.md, from the list to the
// color on `/`: the real sign-in, check, page and database. Only Google and
// Next's request scope are fake.
import { beforeEach, describe, expect, it, vi } from "vitest";
import styles from "@/components/art/FriendAvatar.module.css";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { messages } from "@/lib/messages/messages";
import { jar } from "@/testing/fakeNextRequest";
import {
  FRIENDS,
  setUpSignInWorld,
  signIn,
  visit,
} from "@/testing/googleSignIn.harness";
import { choose, developmentWithoutGoogle } from "@/testing/testSignIn.harness";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));
vi.mock("next/headers.js", () => import("@/testing/fakeNextRequest"));

const NAMES = ["Ana", "Bia", "Caio", "Duda"];
const FILLS = ["primary", "success", "textMuted", "moon"] as const;
const SPACED =
  " Ana@Example.com ,BIA@example.com,  caio@EXAMPLE.COM ,Duda@Example.Com ";

/** A new browser signed in through Google, with no photo on the account. */
async function enter(email: string, name: string): Promise<void> {
  jar.clear();
  await signIn({ email, email_verified: true, name });
}

/** The one substitute of `/`: its text and which friend's fill it has. */
async function shown() {
  const html = await visit();
  const circles = [
    ...html.matchAll(/<span class="([^"]*)" aria-hidden="true">([^<]*)</g),
  ];
  expect(circles).toHaveLength(1);
  const [, classes, text] = circles[0];
  const names = classes.split(" ");
  expect(names).toContain(styles.substitute);
  const fills = FILLS.filter((fill) => names.includes(styles[fill]));
  return { html, text, fills };
}

async function expectFriend(position: number, initials: string) {
  expect((await getSignedInFriend())?.listPosition).toBe(position);
  const { html, text, fills } = await shown();
  expect(fills).toEqual([FILLS[position]]);
  expect(text).toBe(initials);
  expect(html).not.toContain("@");
  expect(html).not.toContain("<img");
}

describe.skipIf(!testDatabaseUrl)("friend avatar", () => {
  useTestDatabase();
  setUpSignInWorld();

  it.each([
    ["as written", FRIENDS.join(",")],
    ["with capitals and spaces", SPACED],
  ])("colors the four friends by the list %s", async (_, list) => {
    vi.stubEnv("ALLOWED_EMAILS", list);
    for (const [position, name] of NAMES.entries()) {
      await enter(FRIENDS[position], name);
      await expectFriend(position, name[0]);
    }
  });

  it("gives each friend the color of their new place once reordered", async () => {
    await enter(FRIENDS[0], "Ana");
    await expectFriend(0, "A");
    vi.stubEnv("ALLOWED_EMAILS", [...FRIENDS].reverse().join(","));
    await expectFriend(3, "A");
  });

  it("gives a new address the replaced one's color, and keeps the others", async () => {
    vi.stubEnv("ALLOWED_EMAILS", FRIENDS.join(",").replace("bia@", "novo@"));
    await enter("novo@example.com", "Novo");
    await expectFriend(1, "N");
    for (const position of [0, 2, 3]) {
      await enter(FRIENDS[position], NAMES[position]);
      await expectFriend(position, NAMES[position][0]);
    }
  });

  it("shows a ghost beside a bare greeting with no name and no photo", async () => {
    await enter(FRIENDS[2], "");
    const html = await visit();
    const circle = `<span class="${styles.substitute} ${styles.nameless}" aria-hidden="true">`;
    expect(html).toContain(`${circle}<svg `);
    expect(html).toContain(`<h1>${messages.signedIn.greeting("")}</h1>`);
    expect(html).not.toContain("@");
  });

  it("sends the photo's address and no email for a friend with a photo", async () => {
    jar.clear();
    await signIn({
      email: FRIENDS[0],
      email_verified: true,
      name: "Ana",
      picture: "https://example.com/a.png",
    });
    const html = await visit();
    expect(html).toContain('src="https://example.com/a.png"');
    expect(html).not.toContain(styles.substitute);
    expect(html).not.toContain("@");
  });

  describe("in local development", () => {
    beforeEach(developmentWithoutGoogle);

    it("gives the four test friends their initial, each in its own color", async () => {
      for (const [position, name] of NAMES.entries()) {
        jar.clear();
        await choose(name);
        await expectFriend(position, name[0]);
      }
    });
  });
});
