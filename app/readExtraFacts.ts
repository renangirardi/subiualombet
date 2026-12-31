import { findUnlistedNames } from "@/lib/db/unlistedDeaths";
import { datesOpen, todayOfGame } from "@/lib/draft/death";
import type { ExtraFacts } from "@/lib/draft/planPick";
import { INITIAL_TURNS } from "@/lib/draft/turnPosition";

/** Whether the year's extra rounds are closed: it is 1 January or later. */
export const yearIsOver = (year: number) =>
  datesOpen(year + 1, todayOfGame(new Date()));

type Asked = { year: number; number: number };

/** What a request about an extra name is checked against; nothing below 21. */
export async function readExtraFacts(
  { year, number }: Asked,
  season: { createdAt: Date } | undefined,
): Promise<ExtraFacts> {
  if (number <= INITIAL_TURNS || !season) return {};
  const dead = await findUnlistedNames(year, season.createdAt);
  return { yearOver: yearIsOver(year), dead };
}
