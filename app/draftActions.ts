"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import type { DraftId, StartResult, UndoResult } from "@/lib/draft/draftState";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { startDraft } from "./startDraft";
import { undoDraft } from "./undoDraft";

// Exactly one value: of four digits, or a moment with milliseconds in UTC.
const yearValues = z.tuple([z.string().regex(/^\d{4}$/)]);
const startedAtValues = z.tuple([z.iso.datetime({ precision: 3 })]);

function readYear(formData: unknown): number | null {
  if (!(formData instanceof FormData)) return null;
  const parsed = yearValues.safeParse(formData.getAll("year"));
  return parsed.success ? Number(parsed.data[0]) : null;
}

function readDraftId(formData: unknown): DraftId | null {
  const year = readYear(formData);
  if (year === null) return null;
  const parsed = startedAtValues.safeParse(
    (formData as FormData).getAll("startedAt"),
  );
  return parsed.success ? { year, startedAt: parsed.data[0] } : null;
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

/**
 * Undoes a draft, deleting it. Public like any server action, so it trusts
 * nothing it is sent. Its answer holds no email and no record id.
 */
export async function undoDraftAction(formData: FormData): Promise<UndoResult> {
  const asked = readDraftId(formData);
  let userId: string | undefined;
  try {
    const friend = await getSignedInFriend();
    if (!friend) {
      // The page then shows the sign-in button.
      revalidatePath("/");
      return { problem: null };
    }
    userId = friend.id;
    if (asked === null) {
      const reason = "bad_request";
      logEvent("warn", "draft_undo_refused", { userId, reason });
      return { problem: "failed" };
    }
    const result = await undoDraft(userId, asked);
    revalidatePath("/");
    return result;
  } catch (error) {
    // No revalidation: without a database the page could not show the message.
    logEvent("error", "draft_undo_failed", {
      ...errorCode(error),
      ...(userId && { userId }),
      ...(asked && { year: asked.year }),
    });
    return { problem: "failed" };
  }
}
