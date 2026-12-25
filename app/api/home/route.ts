import type { HomeAnswer } from "@/lib/contracts/homeState";
import { readDraftState } from "../../readDraftState";
import { readFriend } from "../../readFriend";

export const dynamic = "force-dynamic";

type Failure = "NOT_SIGNED_IN" | "UNAVAILABLE";

const answer = (status: number, body: HomeAnswer | { error: Failure }) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The draft as `/` shows it, the same for each of the four friends. */
export async function GET(): Promise<Response> {
  const friend = await readFriend();
  if (friend === "unavailable") return answer(503, { error: "UNAVAILABLE" });
  if (!friend) return answer(401, { error: "NOT_SIGNED_IN" });

  const draft = await readDraftState();
  if (draft === "unavailable") return answer(503, { error: "UNAVAILABLE" });
  return answer(200, { draft });
}
