"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import type { StartResult } from "@/lib/draft/draftState";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { startDraft } from "./startDraft";

// Exactly one value, of four digits.
const yearValues = z.tuple([z.string().regex(/^\d{4}$/)]);

function readYear(formData: unknown): number | null {
  if (!(formData instanceof FormData)) return null;
  const parsed = yearValues.safeParse(formData.getAll("year"));
  return parsed.success ? Number(parsed.data[0]) : null;
}

/**
 * Starts the draft of a year. Public like any server action, so it trusts
 * nothing it is sent. Its answer holds no email and no record id.
 */
export async function startDraftAction(
  formData: FormData,
): Promise<StartResult> {
  const year = readYear(formData);
  let userId: string | undefined;
  try {
    const friend = await getSignedInFriend();
    if (!friend) {
      // The page then shows the sign-in button.
      revalidatePath("/");
      return { failed: false };
    }
    userId = friend.id;
    if (year === null) {
      logEvent("warn", "draft_start_refused", { userId, reason: "bad_year" });
      return { failed: true };
    }
    const result = await startDraft(userId, year);
    revalidatePath("/");
    return result;
  } catch (error) {
    // No revalidation: without a database the page could not show the message.
    logEvent("error", "draft_start_failed", {
      ...errorCode(error),
      ...(userId && { userId }),
      ...(year !== null && { year }),
    });
    return { failed: true };
  }
}
