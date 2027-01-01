"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { parseSeasonYear } from "@/lib/draft/parseSeasonYear";
import type { CancellingResult, OpeningResult } from "@/lib/draft/roundOpening";
import { INITIAL_ROUNDS, MAX_EXTRA_ROUNDS } from "@/lib/draft/turnPosition";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import {
  cancelRound,
  openRound,
  type AskedCancelling,
  type AskedOpening,
} from "./changeExtraRound";
import { startedAtValues, yearValues } from "./requestValues";

/** Exactly one whole number of one or two digits, in the table's range. */
const within = (min: number, max: number) =>
  z.tuple([
    z
      .string()
      .regex(/^\d{1,2}$/)
      .transform(Number)
      .pipe(z.number().min(min).max(max)),
  ]);

const draftShape = { year: yearValues, startedAt: startedAtValues };

const openingValues = z.object({
  ...draftShape,
  month: within(1, MAX_EXTRA_ROUNDS),
});

const cancellingValues = z.object({
  ...draftShape,
  number: within(INITIAL_ROUNDS + 1, INITIAL_ROUNDS + MAX_EXTRA_ROUNDS),
  openedAt: startedAtValues,
});

/** The values of a form under these names, or nothing for what is no form. */
const entries = (formData: unknown, names: string[]) =>
  formData instanceof FormData
    ? Object.fromEntries(names.map((name) => [name, formData.getAll(name)]))
    : {};

function readOpening(formData: unknown): AskedOpening | null {
  const names = ["year", "startedAt", "month"];
  const parsed = openingValues.safeParse(entries(formData, names));
  if (!parsed.success) return null;
  const year = parseSeasonYear(parsed.data.year[0]);
  const [startedAt] = parsed.data.startedAt;
  const [month] = parsed.data.month;
  return year === null ? null : { year, startedAt, month };
}

function readCancelling(formData: unknown): AskedCancelling | null {
  const names = ["year", "startedAt", "number", "openedAt"];
  const parsed = cancellingValues.safeParse(entries(formData, names));
  if (!parsed.success) return null;
  const year = parseSeasonYear(parsed.data.year[0]);
  const [startedAt] = parsed.data.startedAt;
  const [number] = parsed.data.number;
  const [openedAt] = parsed.data.openedAt;
  return year === null ? null : { year, startedAt, number, openedAt };
}

type Friend = NonNullable<Awaited<ReturnType<typeof getSignedInFriend>>>;

async function act<
  Asked extends { year: number },
  Result extends OpeningResult | CancellingResult,
>(
  action: "open" | "cancel",
  asked: Asked | null,
  change: (friend: Friend, asked: Asked) => Promise<Result>,
): Promise<Result | { problem: null | "failed" }> {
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
      logEvent("warn", "extra_round_refused", { userId, action, reason });
      return { problem: "failed" };
    }
    const result = await change(friend, asked);
    if (result.problem !== "failed") {
      revalidatePath(`/seasons/${asked.year}`);
      revalidatePath(`/seasons/${asked.year}/draft`);
    }
    return result;
  } catch (error) {
    // No revalidation: without a database the page could not show the message.
    logEvent("error", "extra_round_failed", {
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

/** Opens the extra round of a month without points. */
export async function openRoundAction(
  formData: FormData,
): Promise<OpeningResult> {
  return act("open", readOpening(formData), openRound);
}

/** Cancels an extra round that has no pick. */
export async function cancelRoundAction(
  formData: FormData,
): Promise<CancellingResult> {
  return act("cancel", readCancelling(formData), cancelRound);
}
