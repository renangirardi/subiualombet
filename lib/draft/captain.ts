// The captain of each friend: what one friend may see of the four, and what to
// do about a choice. Like draftState.ts, the views hold no email and no record
// id: all of them may reach the browser.
import type { Death } from "./death";
import type { BoardView, OrderPlayer } from "./draftState";
import type { RoundSection } from "./roundOpening";
import { INITIAL_TURNS, turnPosition } from "./turnPosition";
import type { UnlistedDeath } from "./unlistedDeath";

/** A player's place and the turn of their captain, if chosen. */
export type StoredCaptain = { position: number; number: number | null };

export type OwnName = { number: number; name: string };

/** A player's own part: the captain, or the names to choose it from. */
export type OwnCaptain = { captain: string } | { names: OwnName[] };

export type FriendCaptain = {
  player: OrderPlayer;
  /** The friend's names, in turn order: five, and those of extra rounds. */
  names: string[];
  chosen: boolean;
  /** Null when there is none, and while the friend looking may not see it. */
  captain: string | null;
};

export type OverView = {
  kind: "over";
  year: number;
  startedAt: string;
  /** Null for who is not one of the four players. */
  own: OwnCaptain | null;
  /** In draft order. */
  friends: FriendCaptain[];
  /** Whether another friend has no captain yet. */
  waiting: boolean;
  /** The recorded deaths. Their turns are no secret: the draft page has them. */
  deaths: readonly Death[];
  /**
   * The deaths of people in no list, latest first. Without them, the page has no
   * section for them.
   */
  unlisted?: readonly UnlistedDeath[];
  /** How many extra rounds the year has; absent when it has none. */
  extraRounds?: number;
  /** For a player only, and only with an offer or a round to cancel. */
  roundSection?: RoundSection;
  /** The day each extra name was picked, by turn. */
  pickedOn?: readonly PickDay[];
};

/** A pick's turn and the day it was made, by the game's time zone. */
export type PickDay = { number: number; date: string };

/** A year's lists and captains page as one friend sees it. */
export type CaptainView =
  | { kind: "no_year" }
  | { kind: "no_draft"; year: number }
  | { kind: "not_over"; year: number; startedAt: string }
  | OverView;

/**
 * The answer to a choice of captain; null when it is saved, now or by an
 * earlier copy of the request. `already_chosen`: the friend has another one.
 * `undone`: that draft is gone.
 */
export type CaptainResult = {
  problem: "already_chosen" | "undone" | "failed" | null;
};

/**
 * The page of a draft that is over. Nobody chooses knowing another's captain: a
 * player who has none yet is told only who has chosen.
 */
export function overView(
  board: BoardView,
  stored: readonly StoredCaptain[],
  deaths: readonly Death[] = [],
): OverView {
  const { year, startedAt, players, picks, ownPosition, extraRounds } = board;
  const turnOf = (position: number) =>
    stored.find((each) => each.position === position)?.number ?? null;
  const nameOf = (number: number) => picks[number - 1];
  // The turn goes with the name here: a friend is offered theirs to choose by it.
  const turnsOf = (position: number | null) =>
    picks
      .map((name, index) => ({ number: index + 1, name }))
      .filter(({ number }) => turnPosition(number) === position);

  const ownTurn = ownPosition === null ? null : turnOf(ownPosition);
  const choosing = ownPosition !== null && ownTurn === null;
  const friends = players.map((player) => {
    const number = turnOf(player.position);
    const captain = number === null || choosing ? null : nameOf(number);
    const names = turnsOf(player.position).map(({ name }) => name);
    return { player, names, chosen: number !== null, captain };
  });

  let own: OwnCaptain | null = null;
  if (ownTurn !== null) own = { captain: nameOf(ownTurn) };
  else if (choosing) {
    // Only the first five names can be the captain.
    const first = turnsOf(ownPosition).filter(
      ({ number }) => number <= INITIAL_TURNS,
    );
    own = { names: first };
  }
  const waiting = friends.some(
    ({ chosen, player }) => !chosen && player.position !== ownPosition,
  );
  const view = { year, startedAt, own, friends, waiting, deaths };
  return { kind: "over", ...view, ...(extraRounds && { extraRounds }) };
}

export type CaptainStep =
  /** The year's draft is not the one the friend was looking at. */
  | "undone"
  | "not_a_player"
  | "not_over"
  | "not_own_pick"
  /** This friend's captain is already that pick. */
  | "saved"
  | "already_chosen"
  | "save";

export type CaptainRequest = {
  startedAt: string;
  /** The turn of the pick. */
  number: number;
  /** The signed-in friend's address. */
  email: string;
};

export type CaptainSeason = {
  createdAt: Date;
  players: readonly {
    position: number;
    user: { email: string };
    captainPick: { number: number } | null;
  }[];
  _count: { picks: number };
};

/** What to do about a choice, given the year's draft as stored, if any. */
export function planCaptain(
  season: CaptainSeason | null,
  asked: CaptainRequest,
): CaptainStep {
  if (season?.createdAt.toISOString() !== asked.startedAt) return "undone";
  const player = season.players.find((each) => each.user.email === asked.email);
  if (!player) return "not_a_player";
  if (season._count.picks < INITIAL_TURNS) return "not_over";
  // An extra name is never the captain.
  const own = turnPosition(asked.number) === player.position;
  if (!own || asked.number > INITIAL_TURNS) return "not_own_pick";
  if (!player.captainPick) return "save";
  return player.captainPick.number === asked.number
    ? "saved"
    : "already_chosen";
}
