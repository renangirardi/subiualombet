import { describe, expect, it } from "vitest";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import { getDb } from "./getDb";
import { saveFriendSignIn } from "./saveFriendSignIn";

const day1 = {
  email: "ana@example.com",
  name: "Ana",
  imageUrl: "https://example.com/a.png",
  signedInAt: new Date("2026-01-01T00:00:00Z"),
};
const day5 = {
  ...day1,
  name: "Ana Souza",
  imageUrl: null,
  signedInAt: new Date("2026-01-05T00:00:00Z"),
};

describe.skipIf(!testDatabaseUrl)("saveFriendSignIn", () => {
  useTestDatabase();

  it("leaves one record after simultaneous first calls", async () => {
    const saved = await Promise.all(
      Array.from({ length: 10 }, () => saveFriendSignIn(day1)),
    );
    expect(new Set(saved.map((record) => record.id)).size).toBe(1);
    expect(await getDb().user.count()).toBe(1);
  });

  it("keeps the most recent sign-in, whichever call ends last", async () => {
    await Promise.all([day5, day1, day5, day1].map(saveFriendSignIn));
    const before = await getDb().user.findFirstOrThrow();
    expect(await saveFriendSignIn(day1)).toMatchObject(day5);
    expect(await saveFriendSignIn(day5)).toMatchObject(day5);
    expect(await getDb().user.findFirstOrThrow()).toEqual(before);
  });
});
