import { describe, expect, it } from "vitest";
import { testDatabaseUrl, useTestDatabase } from "@/testing/useTestDatabase";
import type { Prisma } from "./generated/client";
import { getDb } from "./getDb";
import { saveFriendSignIn } from "./saveFriendSignIn";

const day1 = {
  email: "ana@example.com",
  name: "Ana",
  imageUrl: "https://example.com/a.png",
  signedInAt: new Date("2026-01-01T00:00:00Z"),
};
const day3 = {
  ...day1,
  name: "Ana B",
  signedInAt: new Date("2026-01-03T00:00:00Z"),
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

  // The other write is held uncommitted until this call has read past it and
  // waits on its lock, so this call is sure to finish last.
  async function finishAfter(
    other: (users: Prisma.TransactionClient["user"]) => Promise<unknown>,
    signIn: typeof day1 | typeof day5 = day3,
  ) {
    const { last } = await getDb().$transaction(async (tx) => {
      await other(tx.user);
      const call = saveFriendSignIn(signIn);
      await expect.poll(waitingOnALock).toBe(true);
      return { last: call };
    });
    return last;
  }

  async function waitingOnALock() {
    const rows = await getDb().$queryRaw<unknown[]>`
      SELECT 1 FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    return rows.length > 0;
  }

  it("changes nothing when a newer sign-in is written during an older call", async () => {
    await saveFriendSignIn(day1);
    const older = await finishAfter((users) =>
      users.update({ where: { email: day5.email }, data: day5 }),
    );
    expect(older).toMatchObject(day5);
    expect(await getDb().user.findFirstOrThrow()).toMatchObject(day5);
  });

  it("changes nothing when a newer sign-in creates the record during an older call", async () => {
    const older = await finishAfter((users) => users.create({ data: day5 }));
    expect(older).toMatchObject(day5);
    expect(await getDb().user.count()).toBe(1);
  });

  it("keeps a newer first call's values when an older sign-in creates the record first", async () => {
    const newer = await finishAfter(
      (users) => users.create({ data: day1 }),
      day5,
    );
    expect(newer).toMatchObject(day5);
    expect(await getDb().user.findFirstOrThrow()).toMatchObject(day5);
    expect(await getDb().user.count()).toBe(1);
  });
});
