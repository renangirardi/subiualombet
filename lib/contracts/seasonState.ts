// `zod/mini`: this schema is also sent to the browser.
import { z } from "zod/mini";
import { PLAYER_COUNT } from "@/lib/draft/draftRules";
import {
  MAX_EXTRA_ROUNDS,
  TURN_LIMIT,
  turnCount,
} from "@/lib/draft/turnPosition";

const player = z.object({
  position: z.int(),
  name: z.string(),
  imageUrl: z.nullable(z.string()),
  listPosition: z.nullable(z.int()),
});

const fields = z.object({
  year: z.int(),
  startedAt: z.string(),
  players: z.array(player).check(z.length(PLAYER_COUNT)),
  picks: z.array(z.string()).check(z.maxLength(TURN_LIMIT)),
  onTurn: z.boolean(),
  ownPosition: z.nullable(z.int()),
  // Sent only for a year with extra rounds.
  extraRounds: z.optional(
    z.int().check(z.minimum(1), z.maximum(MAX_EXTRA_ROUNDS)),
  ),
  extraClosed: z.optional(z.boolean()),
});

// At most as many names as the board has turns.
const board = fields.check(
  z.refine(({ picks, extraRounds }) => picks.length <= turnCount(extraRounds)),
);

/** The good answer of `GET /api/seasons/[year]`. */
export const seasonAnswer = z.object({ board: z.nullable(board) });

export type SeasonAnswer = z.infer<typeof seasonAnswer>;
