"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import type {
  CorrectionResult,
  DraftId,
  PickResult,
  StartResult,
  UndoResult,
} from "@/lib/draft/draftState";
import { TURN_COUNT } from "@/lib/draft/turnPosition";
import { parseSeasonYear } from "@/lib/draft/parseSeasonYear";
import { cleanPickName } from "@/lib/draft/pickName";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { correctPick, type AskedCorrection } from "./correctPick";
import { pickDraft, type AskedPick } from "./pickDraft";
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

const pickValues = z.object({
  year: yearValues,
  startedAt: startedAtValues,
  number: z.tuple([z.string().regex(/^\d{1,2}$/)]),
  name: z.tuple([z.string()]),
});

/** The pick a form asks for, its name cleaned, or null when it is malformed. */
function readPick(formData: unknown): AskedPick | null {
  if (!(formData instanceof FormData)) return null;
  const parsed = pickValues.safeParse({
    year: formData.getAll("year"),
    startedAt: formData.getAll("startedAt"),
    number: formData.getAll("number"),
    name: formData.getAll("name"),
  });
  if (!parsed.success) return null;
  const year = parseSeasonYear(parsed.data.year[0]);
  const number = Number(parsed.data.number[0]);
  const cleaned = cleanPickName(parsed.data.name[0]);
  if (year === null || number < 1 || number > TURN_COUNT) return null;
  if (cleaned.problem !== null) return null;
  const [startedAt] = parsed.data.startedAt;
  return { year, startedAt, number, name: cleaned.name };
}

const currentValues = z.tuple([z.string()]);

/** As `readPick`, with the saved name the friend saw. */
function readCorrection(formData: unknown): AskedCorrection | null {
  const pick = readPick(formData);
  if (!pick) return null;
  const parsed = currentValues.safeParse(
    (formData as FormData).getAll("current"),
  );
  return parsed.success ? { ...pick, current: parsed.data[0] } : null;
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

/**
 * Saves a pick of the friend on turn. Public like any server action, so it
 * trusts nothing it is sent. Its answer holds only what went wrong.
 */
export async function pickAction(formData: FormData): Promise<PickResult> {
  const asked = readPick(formData);
  let userId: string | undefined;
  try {
    const friend = await getSignedInFriend();
    if (!friend) {
      // The draft's page then sends the friend to `/`.
      revalidatePath("/");
      return { problem: null };
    }
    userId = friend.id;
    if (asked === null) {
      const reason = "bad_request";
      logEvent("warn", "draft_pick_refused", { userId, reason });
      return { problem: "failed" };
    }
    const result = await pickDraft(friend, asked);
    if (result.problem !== "failed") {
      revalidatePath(`/seasons/${asked.year}/draft`);
    }
    return result;
  } catch (error) {
    // No revalidation: without a database the page could not show the message.
    logEvent("error", "draft_pick_failed", {
      ...errorCode(error),
      ...(userId && { userId }),
      ...(asked && { year: asked.year }),
    });
    return { problem: "failed" };
  }
}

/**
 * Corrects the spelling of a pick of the signed-in friend. Public like any
 * server action, so it trusts nothing it is sent. Its answer holds only what
 * went wrong.
 */
export async function correctAction(
  formData: FormData,
): Promise<CorrectionResult> {
  const asked = readCorrection(formData);
  let userId: string | undefined;
  try {
    const friend = await getSignedInFriend();
    if (!friend) {
      // The draft's page then sends the friend to `/`.
      revalidatePath("/");
      return { problem: null };
    }
    userId = friend.id;
    if (asked === null) {
      const reason = "bad_request";
      logEvent("warn", "draft_correction_refused", { userId, reason });
      return { problem: "failed" };
    }
    const result = await correctPick(friend, asked);
    if (result.problem !== "failed") {
      revalidatePath(`/seasons/${asked.year}/draft`);
    }
    return result;
  } catch (error) {
    // No revalidation: without a database the page could not show the message.
    logEvent("error", "draft_correction_failed", {
      ...errorCode(error),
      ...(userId && { userId }),
      ...(asked && { year: asked.year }),
    });
    return { problem: "failed" };
  }
}
