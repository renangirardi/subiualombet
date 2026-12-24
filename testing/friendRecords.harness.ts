// Several browsers of the same friends, over the real sign-in and database.
// Used with `@/testing/googleSignIn.harness`.
import { expect, vi } from "vitest";
import { getDb } from "@/lib/db/getDb";
import { jar } from "@/testing/fakeNextRequest";
import type { FakeProfile } from "@/testing/fakeGoogle";
import { DAY, signIn } from "@/testing/googleSignIn.harness";

export const PHOTO = "https://example.com/a.png";
export const NEW_PHOTO = "https://photos.example.net/b.png?s=96&v=2";

export type Browser = ReadonlyMap<string, string>;

/** Puts this browser's cookies where the server reads them. */
export function useBrowser(browser: Browser): void {
  jar.clear();
  for (const [name, value] of browser) jar.set(name, value);
}

/** Moves the clock to the given day, day 1 being the harness's start. */
export function onDay(day: number): void {
  vi.setSystemTime(Date.parse("2026-01-01T00:00:00Z") + (day - 1) * DAY);
}

/** A sign-in on a browser with no cookies yet, which is then returned. */
export async function newBrowser(
  day: number,
  profile: FakeProfile,
): Promise<Browser> {
  onDay(day);
  jar.clear();
  await signIn(profile);
  return new Map(jar);
}

export function records() {
  return getDb().user.findMany({ orderBy: { email: "asc" } });
}

export async function onlyRecord() {
  const all = await records();
  expect(all).toHaveLength(1);
  return all[0];
}
