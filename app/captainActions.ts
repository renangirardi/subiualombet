"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import type { CaptainResult } from "@/lib/draft/captain";
import { parseSeasonYear } from "@/lib/draft/parseSeasonYear";
import { TURN_COUNT } from "@/lib/draft/turnPosition";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { chooseCaptain, type AskedCaptain } from "./chooseCaptain";

// Exactly one value of each. The checks of the year and of the moment are those
// of draftActions.ts, private to it.
const captainValues = z.object({
  year: z.tuple([z.string().regex(/^\d{4}$/)]),
  startedAt: z.tuple([z.iso.datetime({ precision: 3 })]),
  number: z.tuple([z.string().regex(/^\d{1,2}$/)]),
});

/** The choice a form asks for, or null when it is malformed. */
function readCaptain(formData: unknown): AskedCaptain | null {
  if (!(formData instanceof FormData)) return null;
  const parsed = captainValues.safeParse({
    year: formData.getAll("year"),
    startedAt: formData.getAll("startedAt"),
    number: formData.getAll("number"),
  });
  if (!parsed.success) return null;
  const year = parseSeasonYear(parsed.data.year[0]);
  const number = Number(parsed.data.number[0]);
  if (year === null || number < 1 || number > TURN_COUNT) return null;
  return { year, startedAt: parsed.data.startedAt[0], number };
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
