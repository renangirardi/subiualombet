// `zod/mini`: this schema is also sent to the browser.
import { z } from "zod/mini";
import { PLAYER_COUNT } from "@/lib/draft/draftRules";
import { TURN_COUNT } from "@/lib/draft/turnPosition";

const player = z.object({
  position: z.int(),
  name: z.string(),
  imageUrl: z.nullable(z.string()),
  listPosition: z.nullable(z.int()),
});

const board = z.object({
  year: z.int(),
  startedAt: z.string(),
  players: z.array(player).check(z.length(PLAYER_COUNT)),
  picks: z.array(z.string()).check(z.maxLength(TURN_COUNT)),
  onTurn: z.boolean(),
  ownPosition: z.nullable(z.int()),
});

/** The good answer of `GET /api/seasons/[year]`. */
export const seasonAnswer = z.object({ board: z.nullable(board) });

export type SeasonAnswer = z.infer<typeof seasonAnswer>;
