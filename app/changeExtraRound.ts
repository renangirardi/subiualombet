import { withLockedSeason } from "@/lib/db/extraRounds";
import {
  planCancelling,
  planOpening,
  type CancellingResult,
  type OpeningResult,
} from "@/lib/draft/roundOpening";
import { logEvent } from "@/lib/logging/logEvent";

type Friend = { id: string; email: string };

export type AskedOpening = { year: number; startedAt: string; month: number };

export type AskedCancelling = {
  year: number;
  startedAt: string;
  number: number;
  openedAt: string;
};

function refused(userId: string, action: "open" | "cancel", reason: string) {
  logEvent("warn", "extra_round_refused", { userId, action, reason });
  return { problem: "failed" as const };
}

/** Opens the round of a month without points, if it still can be opened. */
export async function openRound(
  friend: Friend,
  asked: AskedOpening,
): Promise<OpeningResult> {
  const { year, month } = asked;
  const done = await withLockedSeason(year, async (locked) => {
    const { season, deaths } = locked;
    // Read after the lock: the month may have turned while waiting for it.
    const now = new Date();
    const request = { ...asked, email: friend.email };
    const plan = planOpening(season, request, deaths, now);
    if (plan.step === "open") {
      await locked.open({
        number: plan.number,
        dryMonth: month,
        openedByUserId: friend.id,
        createdAt: now,
      });
    }
    return { plan, seasonId: season?.id ?? "" };
  });
  const { plan, seasonId } = done;
  const userId = friend.id;
  if (plan.step === "open") {
    const { number } = plan;
    const fields = { userId, seasonId, year, number, month };
    logEvent("info", "extra_round_opened", fields);
    return { problem: null };
  }
  if (plan.step === "done") return { problem: null };
  const { step } = plan;
  if (step === "undone" || step === "expired" || step === "had_points") {
    return { problem: step };
  }
  return refused(userId, "open", step);
}

/** Cancels the year's last extra round while it has no pick. */
export async function cancelRound(
  friend: Friend,
  asked: AskedCancelling,
): Promise<CancellingResult> {
  const { year, number } = asked;
  const done = await withLockedSeason(year, async (locked) => {
    const { season } = locked;
    const request = { ...asked, email: friend.email };
    const step = planCancelling(season, request, new Date());
    const round = season?.extraRounds.find((each) => each.number === number);
    if (step === "cancel") await locked.cancel(number);
    return { step, seasonId: season?.id ?? "", month: round?.dryMonth ?? 0 };
  });
  const { step, seasonId, month } = done;
  const userId = friend.id;
  if (step === "cancel") {
    const fields = { userId, seasonId, year, number, month };
    logEvent("info", "extra_round_cancelled", fields);
    return { problem: null };
  }
  if (step === "done") return { problem: null };
  if (step === "not_a_player") return refused(userId, "cancel", step);
  if (step === "other_opening" || step === "not_last") {
    return { problem: "changed" };
  }
  return { problem: step };
}
