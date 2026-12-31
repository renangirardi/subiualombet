// The points of the four friends, and who is ahead or has won. Computed only
// from what the friend looking is told: a captain they may not see is null in
// the view, so it cannot reach the points (docs/features/scoreboard.md, "What
// each friend sees").
import type { FriendCaptain, OverView } from "./captain";
import { turnsOf } from "./death";
import type { OrderPlayer } from "./draftState";
import { TURN_LIMIT } from "./turnPosition";

export type Standing = {
  player: OrderPlayer;
  points: number;
  /** Shared by ties; null while there is no recorded death. */
  place: number | null;
};

export type Verdict =
  /** No recorded death: nobody has scored, or, the year over, all four won. */
  | { kind: "no_death" }
  /** The year is over, and who won is told after one's own choice. */
  | { kind: "choose_first" }
  /** Those in first place, in draft order. */
  | { kind: "ahead" | "won"; first: OrderPlayer[] };

export type Scoreboard = {
  /** Most points first; equal points in draft order. */
  standings: Standing[];
  verdict: Verdict;
  /** The friend looking has no captain yet: the others' count 1. */
  choosing: boolean;
};

function pointsOf(friend: FriendCaptain, dead: ReadonlySet<number>) {
  const { player, names, captain } = friend;
  // Over the names the friend has: a turn with no pick is worth nothing.
  const turns = turnsOf(player.position, TURN_LIMIT);
  return names.reduce((sum, name, index) => {
    if (!dead.has(turns[index])) return sum;
    return sum + (name === captain ? 2 : 1);
  }, 0);
}

function verdictOf(
  standings: readonly Standing[],
  choosing: boolean,
  yearOver: boolean,
): Verdict {
  if (standings[0].place === null) return { kind: "no_death" };
  if (yearOver && choosing) return { kind: "choose_first" };
  // Equal points keep the draft order, so these are in it too.
  const first = standings
    .filter(({ place }) => place === 1)
    .map(({ player }) => player);
  return { kind: yearOver ? "won" : "ahead", first };
}

export function scoreboard(view: OverView, yearOver: boolean): Scoreboard {
  const dead = new Set(view.deaths.map((death) => death.number));
  const choosing = view.own !== null && "names" in view.own;
  const scored = view.friends.map((friend) => ({
    player: friend.player,
    points: pointsOf(friend, dead),
  }));
  // A new array, sorted in place: `toSorted` is missing from Firefox 111 to 114,
  // which the build supports.
  const standings = scored
    .map((each) => ({
      ...each,
      place:
        dead.size === 0
          ? null
          : 1 + scored.filter((other) => other.points > each.points).length,
    }))
    .sort((a, b) => b.points - a.points);
  return {
    standings,
    verdict: verdictOf(standings, choosing, yearOver),
    choosing,
  };
}
