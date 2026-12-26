"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import {
  isDay,
  type DeathAction,
  type DeathRequest,
  type DeathResult,
} from "@/lib/draft/death";
import { parseSeasonYear } from "@/lib/draft/parseSeasonYear";
import { TURN_COUNT } from "@/lib/draft/turnPosition";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { changeDeath } from "./changeDeath";

// Exactly one value of each. The checks of the year and of the moment are those
// of draftActions.ts, private to it.
const deathValues = z.object({
  year: z.tuple([z.string().regex(/^\d{4}$/)]),
  startedAt: z.tuple([z.iso.datetime({ precision: 3 })]),
  number: z.tuple([z.string().regex(/^\d{1,2}$/)]),
  date: z.tuple([z.string().refine(isDay)]),
});

/** The request a form asks for, or null when it is malformed. */
function readDeath(formData: unknown): DeathRequest | null {
  if (!(formData instanceof FormData)) return null;
  const parsed = deathValues.safeParse({
    year: formData.getAll("year"),
    startedAt: formData.getAll("startedAt"),
    number: formData.getAll("number"),
    date: formData.getAll("date"),
  });
  if (!parsed.success) return null;
  const year = parseSeasonYear(parsed.data.year[0]);
  const number = Number(parsed.data.number[0]);
  if (year === null || number < 1 || number > TURN_COUNT) return null;
  const [startedAt] = parsed.data.startedAt;
  return { year, startedAt, number, date: parsed.data.date[0] };
}

async function act(
  action: DeathAction,
  formData: unknown,
): Promise<DeathResult> {
  const asked = readDeath(formData);
  let userId: string | undefined;
  try {
    const friend = await getSignedInFriend();
    if (!friend) {
      // The season's page then sends the friend to `/`.
      revalidatePath("/");
      return { problem: null };
    }
    userId = friend.id;
    if (asked === null) {
      const reason = "bad_request";
      logEvent("warn", "death_refused", { userId, action, reason });
      return { problem: "failed" };
    }
    const result = await changeDeath({ action, userId, asked });
    if (result.problem !== "failed") {
      revalidatePath(`/seasons/${asked.year}`);
    }
    return result;
  } catch (error) {
    // No revalidation: without a database the page could not show the message.
    logEvent("error", "death_failed", {
      action,
      ...errorCode(error),
      ...(userId && { userId }),
      ...(asked && { year: asked.year }),
    });
    return { problem: "failed" };
  }
}

// Public like any server action, so both trust nothing they are sent. Their
// answer holds only what went wrong.

/** Records that the person of a pick died. */
export async function recordDeathAction(
  formData: FormData,
): Promise<DeathResult> {
  return act("record", formData);
}

/** Erases the record of a death. */
export async function removeDeathAction(
  formData: FormData,
): Promise<DeathResult> {
  return act("undo", formData);
}
