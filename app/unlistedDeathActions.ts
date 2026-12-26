"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { isDay } from "@/lib/draft/death";
import { parseSeasonYear } from "@/lib/draft/parseSeasonYear";
import { cleanPickName } from "@/lib/draft/pickName";
import type {
  UnlistedRequest,
  UnlistedResult,
} from "@/lib/draft/unlistedDeath";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { changeUnlistedDeath } from "./changeUnlistedDeath";
import { startedAtValues, yearValues } from "./requestValues";

// Exactly one value of each.
const unlistedValues = z.object({
  year: yearValues,
  startedAt: startedAtValues,
  name: z.tuple([z.string()]),
  date: z.tuple([z.string().refine(isDay)]),
});

/** The request a form asks for, or null when it is malformed. */
function readRequest(formData: unknown): UnlistedRequest | null {
  if (!(formData instanceof FormData)) return null;
  const parsed = unlistedValues.safeParse({
    year: formData.getAll("year"),
    startedAt: formData.getAll("startedAt"),
    name: formData.getAll("name"),
    date: formData.getAll("date"),
  });
  if (!parsed.success) return null;
  const year = parseSeasonYear(parsed.data.year[0]);
  const cleaned = cleanPickName(parsed.data.name[0]);
  if (year === null || cleaned.problem !== null) return null;
  const startedAt = parsed.data.startedAt[0];
  return { year, startedAt, name: cleaned.name, date: parsed.data.date[0] };
}

async function act(
  action: "record" | "undo",
  formData: unknown,
): Promise<UnlistedResult> {
  const asked = readRequest(formData);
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
      logEvent("warn", "unlisted_death_refused", { userId, action, reason });
      return { problem: "failed" };
    }
    const result = await changeUnlistedDeath({ action, userId, asked });
    if (result.problem !== "failed") {
      revalidatePath(`/seasons/${asked.year}`);
    }
    return result;
  } catch (error) {
    // No revalidation: without a database the page could not show the message.
    logEvent("error", "unlisted_death_failed", {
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

/** Records the death of someone who is in no list. */
export async function recordUnlistedDeathAction(
  formData: FormData,
): Promise<UnlistedResult> {
  return act("record", formData);
}

/** Erases such a record. */
export async function removeUnlistedDeathAction(
  formData: FormData,
): Promise<UnlistedResult> {
  return act("undo", formData);
}
