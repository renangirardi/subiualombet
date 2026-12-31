"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import type { CaptainResult } from "@/lib/draft/captain";
import { INITIAL_TURNS } from "@/lib/draft/turnPosition";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { chooseCaptain, type AskedCaptain } from "./chooseCaptain";
import { toTurn, turnEntries, turnShape } from "./requestValues";

// Exactly one value of each.
const captainValues = z.object(turnShape);

/** The choice a form asks for, or null when it is malformed. */
function readCaptain(formData: unknown): AskedCaptain | null {
  if (!(formData instanceof FormData)) return null;
  const parsed = captainValues.safeParse(turnEntries(formData));
  // An extra name is never the captain.
  return parsed.success ? toTurn(parsed.data, INITIAL_TURNS) : null;
}

/**
 * Names the captain of the signed-in friend, once and for good. Public like any
 * server action, so it trusts nothing it is sent. Its answer holds only what
 * went wrong.
 */
export async function captainAction(
  formData: FormData,
): Promise<CaptainResult> {
  const asked = readCaptain(formData);
  let userId: string | undefined;
  try {
    const friend = await getSignedInFriend();
    if (!friend) {
      // The captains' page then sends the friend to `/`.
      revalidatePath("/");
      return { problem: null };
    }
    userId = friend.id;
    if (asked === null) {
      const reason = "bad_request";
      logEvent("warn", "captain_refused", { userId, reason });
      return { problem: "failed" };
    }
    const result = await chooseCaptain(friend, asked);
    if (result.problem !== "failed") {
      revalidatePath(`/seasons/${asked.year}`);
    }
    return result;
  } catch (error) {
    // No revalidation: without a database the page could not show the message.
    logEvent("error", "captain_failed", {
      ...errorCode(error),
      ...(userId && { userId }),
      ...(asked && { year: asked.year }),
    });
    return { problem: "failed" };
  }
}
