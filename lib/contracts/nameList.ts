// `zod/mini`: this schema is also sent to the browser.
import { z } from "zod/mini";

/** The good answer of `GET /api/names`. */
export const namesAnswer = z.object({ names: z.array(z.string()) });

export type NamesAnswer = z.infer<typeof namesAnswer>;
