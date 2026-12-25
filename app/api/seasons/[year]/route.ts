import type { SeasonAnswer } from "@/lib/contracts/seasonState";
import { parseSeasonYear } from "@/lib/draft/parseSeasonYear";
import { readDraftBoard } from "../../../readDraftState";
import { readFriend } from "../../../readFriend";

export const dynamic = "force-dynamic";

type Failure = "NOT_SIGNED_IN" | "NO_SUCH_YEAR" | "UNAVAILABLE";

const answer = (status: number, body: SeasonAnswer | { error: Failure }) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

type Context = { params: Promise<{ year: string }> };

/** A year's draft as its page shows it to the friend who asks. */
export async function GET(_: Request, { params }: Context): Promise<Response> {
  const friend = await readFriend();
  if (friend === "unavailable") return answer(503, { error: "UNAVAILABLE" });
  // Before anything about the address, so that it tells a stranger nothing.
  if (!friend) return answer(401, { error: "NOT_SIGNED_IN" });

  const year = parseSeasonYear((await params).year);
  if (year === null) return answer(404, { error: "NO_SUCH_YEAR" });
  const board = await readDraftBoard(year, friend.email);
  if (board === "unavailable") return answer(503, { error: "UNAVAILABLE" });
  return answer(200, { board });
}
