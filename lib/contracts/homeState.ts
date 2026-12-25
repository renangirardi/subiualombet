// `zod/mini`: this schema is also sent to the browser.
import { z } from "zod/mini";
import { seasonAnswer } from "./seasonState";

// The same four players as a board's.
const { players } = seasonAnswer.shape.board.def.innerType.shape;

const order = z.object({
  year: z.int(),
  startedAt: z.string(),
  players,
  hasPicks: z.boolean(),
});

const start = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("waiting"),
    names: z.array(z.string()),
    missing: z.int(),
  }),
  z.object({ kind: z.literal("ready"), years: z.array(z.int()) }),
]);

/** The good answer of `GET /api/home`. */
export const homeAnswer = z.object({
  draft: z.object({ order: z.nullable(order), start: z.nullable(start) }),
});

export type HomeAnswer = z.infer<typeof homeAnswer>;
