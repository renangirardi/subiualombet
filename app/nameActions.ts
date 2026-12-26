"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { deleteName, insertNames } from "@/lib/db/names";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import {
  namesToSave,
  repeatedNames,
  type AddNamesResult,
  type RemoveNameResult,
} from "@/lib/names/nameSaving";
import { readNameLines } from "@/lib/names/readNameLines";

// Exactly one value, and it is text.
const namesValues = z.tuple([z.string()]);
// The same, of 1 to 80 characters, counted in code points.
const nameValues = z.tuple([
  z.string().refine((name) => name !== "" && [...name].length <= 80),
]);

/** The lines a form sends, or null when it is malformed. */
function readSending(formData: unknown) {
  if (!(formData instanceof FormData)) return null;
  const parsed = namesValues.safeParse(formData.getAll("names"));
  if (!parsed.success) return null;
  const lines = readNameLines(parsed.data[0]);
  return lines.problem === null ? lines : null;
}

/** The spelling a form asks to remove, or null when it is malformed. */
function readRemoval(formData: unknown) {
  if (!(formData instanceof FormData)) return null;
  const parsed = nameValues.safeParse(formData.getAll("name"));
  return parsed.success ? parsed.data[0] : null;
}

/**
 * Registers the names, one per line. Public like any server action, so it trusts
 * nothing it is sent. Its answer holds no email and no record id.
 */
export async function addNamesAction(
  formData: FormData,
): Promise<AddNamesResult> {
  let userId: string | undefined;
  try {
    const friend = await getSignedInFriend();
    // The page then goes to `/`.
    if (!friend) return { problem: "signed_out" };
    userId = friend.id;
    const sending = readSending(formData);
    if (!sending) {
      const reason = "bad_request";
      logEvent("warn", "names_add_refused", { userId, reason });
      return { problem: "failed" };
    }
    const { names, invalid } = sending;
    const rows = namesToSave(names);
    const inserted = rows.length ? await insertNames(rows) : [];
    const repeated = repeatedNames(names, inserted);
    const added = inserted.length;
    logEvent("info", "names_added", {
      userId,
      added,
      repeated: repeated.length,
      invalid: invalid.length,
    });
    revalidatePath("/names");
    return { problem: null, added, repeated, invalid };
  } catch (error) {
    // No revalidation: without a database the page could not show the message.
    logEvent("error", "names_add_failed", {
      ...errorCode(error),
      ...(userId && { userId }),
    });
    return { problem: "failed" };
  }
}

/**
 * Removes the name with exactly this spelling. A name already gone answers as a
 * removed one. Public like any server action; the logs never hold the name.
 */
export async function removeNameAction(
  formData: FormData,
): Promise<RemoveNameResult> {
  let userId: string | undefined;
  try {
    const friend = await getSignedInFriend();
    if (!friend) return { problem: "signed_out" };
    userId = friend.id;
    const name = readRemoval(formData);
    if (name === null) {
      const reason = "bad_request";
      logEvent("warn", "names_remove_refused", { userId, reason });
      return { problem: "failed" };
    }
    const removed = await deleteName(name);
    logEvent("info", "names_removed", { userId, removed });
    revalidatePath("/names");
    return { problem: null };
  } catch (error) {
    logEvent("error", "names_remove_failed", {
      ...errorCode(error),
      ...(userId && { userId }),
    });
    return { problem: "failed" };
  }
}
