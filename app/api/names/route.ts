import type { NamesAnswer } from "@/lib/contracts/nameList";
import { readFriend } from "../../readFriend";
import { readNames } from "../../readNames";

export const dynamic = "force-dynamic";

type Failure = "NOT_SIGNED_IN" | "UNAVAILABLE";

const answer = (status: number, body: NamesAnswer | { error: Failure }) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Every registered name, as the list of a pick shows them. */
export async function GET(): Promise<Response> {
  const friend = await readFriend();
  if (friend === "unavailable") return answer(503, { error: "UNAVAILABLE" });
  if (!friend) return answer(401, { error: "NOT_SIGNED_IN" });
  const names = await readNames();
  if (names === "unavailable") return answer(503, { error: "UNAVAILABLE" });
  return answer(200, { names });
}
