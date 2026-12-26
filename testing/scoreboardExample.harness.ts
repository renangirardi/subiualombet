// The example of docs/features/scoreboard.md, written to the disposable
// database. Used by the scoreboard's `*.db.test.ts` files, which mock as
// `captain.harness.ts` asks.
import { vi } from "vitest";
import {
  addPicks,
  draftWithPicks,
  openCaptains,
  setCaptain,
} from "@/testing/captain.harness";
import { addDeath } from "@/testing/death.harness";
import { enter } from "@/testing/draftPage.harness";
import { addDraft } from "@/testing/draftPick.harness";
import type { Browser } from "@/testing/friendRecords.harness";
import { FRIENDS, LIST } from "@/testing/googleSignIn.harness";
import { readScoreboard } from "@/testing/scoreboard.harness";

/** The day of the example, at noon in São Paulo: the year 2027 is over. */
export const AFTER = new Date("2028-01-15T15:00:00Z");

/** Eva, in Bia's place in the list since the draw. */
export function enterEva() {
  const [, bia] = FRIENDS;
  vi.stubEnv("ALLOWED_EMAILS", LIST.replace(bia, "eva@example.com"));
  return enter("Eva", { email: "eva@example.com" });
}

/** The deaths of 2027: turn 1, turns 6 and 11, and turn 2. */
export async function addExampleDeaths() {
  await addDeath(1, "2027-01-01");
  await addDeath(6, "2027-07-28");
  await addDeath(11, "2027-07-28");
  await addDeath(2, "2027-12-31");
}

/**
 * The captains of turns 2, 3 and 4, the deaths, and a draft of 2028 with a
 * death on its turn 5.
 */
export async function exampleDraft() {
  const world = await draftWithPicks();
  for (const turn of [2, 3, 4]) await setCaptain(turn);
  await addExampleDeaths();
  await addDraft(2028);
  await addPicks(2028);
  await addDeath(5, "2028-01-10", "Ana", 2028);
  return world;
}

export async function scoreboardFor(browser: Browser, segment = "2027") {
  return readScoreboard(await openCaptains(browser, segment));
}
