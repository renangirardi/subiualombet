// The example of docs/features/extra-round.md, written to the disposable
// database. Used by the extra rounds' `*.db.test.ts` files, which mock as
// `captain.harness.ts` asks.
import { vi } from "vitest";
import { addPicks, setCaptain } from "@/testing/captain.harness";
import { addDeath } from "@/testing/death.harness";
import { enterAll, NAMES } from "@/testing/draftPage.harness";
import { addDraft, type Friends } from "@/testing/draftPick.harness";
import { addExtraPick, openExtraRound } from "@/testing/extraRound.harness";
import { addUnlisted } from "@/testing/unlistedDeath.harness";

/** The day of the example, at noon in São Paulo. */
export const LAST_DAY = new Date("2027-12-31T15:00:00Z");
export const ROUND_6_DAY = new Date("2027-02-05T15:00:00Z");
/** 23:59 on 31 December 2027 in São Paulo, and the minute after. */
export const BEFORE_MIDNIGHT = new Date("2028-01-01T02:59:00Z");
export const MIDNIGHT = new Date("2028-01-01T03:00:00Z");

/** The names of turns 21 to 25. */
export const EXTRA = ["Jô", "Angela", "Belchior", "Cássia", "Milton"];

/** New sign-ins at this moment: an older one would have run out. */
export async function signInAt(moment: Date): Promise<Friends> {
  vi.setSystemTime(moment);
  const browsers = await enterAll();
  return Object.fromEntries(NAMES.map((name, i) => [name, browsers[i]]));
}

/** Rounds 6 and 7, their picks, the captains and the deaths. */
export async function exampleWorld(today = LAST_DAY) {
  const friends = await signInAt(today);
  const draft = await addDraft(2027);
  await addPicks(2027);
  await openExtraRound(6, 1);
  for (const [index, name] of EXTRA.slice(0, 4).entries()) {
    await addExtraPick(21 + index, name, ROUND_6_DAY);
  }
  await openExtraRound(7, 3);
  await addExtraPick(25, EXTRA[4], new Date("2027-04-03T15:00:00Z"));
  for (const turn of [2, 3, 4]) await setCaptain(turn);
  await addDeath(21, "2027-02-05");
  await addDeath(4, "2027-04-10");
  await addDeath(24, "2027-04-20");
  await addDeath(25, "2027-12-31");
  await addUnlisted("Tim Maia", "2027-05-01");
  return { friends, draft };
}
