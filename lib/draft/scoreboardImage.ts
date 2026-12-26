// What the scoreboard image counts (docs/features/scoreboard-image.md). The
// image goes to a group where someone may not have chosen a captain yet, so
// what its maker may see is not the measure.
import type { OverView } from "./captain";
import { scoreboard, type Standing, type Verdict } from "./scoreboard";

export type ScoreboardImage = {
  year: number;
  /** The day the points are of: "2028-01-15". */
  date: string;
  /** A captain counts 2. Otherwise the image is the reduced one. */
  full: boolean;
  yearOver: boolean;
  standings: Standing[];
  /** `choose_first`: reduced, the year over: who won is not said. */
  verdict: Verdict;
};

/**
 * The same view as told to a friend who knows no captain and has not chosen.
 * `own` matters too: without it, reduced points would still name a winner.
 */
const reduced = (view: OverView): OverView => ({
  ...view,
  own: { names: [] },
  friends: view.friends.map((friend) => ({ ...friend, captain: null })),
});

export function scoreboardImage(
  view: OverView,
  yearOver: boolean,
  date: string,
): ScoreboardImage {
  const full = view.friends.every((friend) => friend.chosen);
  const counted = full ? view : reduced(view);
  const { standings, verdict } = scoreboard(counted, yearOver);
  return { year: view.year, date, full, yearOver, standings, verdict };
}
