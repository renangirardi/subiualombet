import type { Death, DeathAction, DeathResult } from "@/lib/draft/death";
import type { DraftId } from "@/lib/draft/draftState";
import { focusHeading } from "./focusHeading";
import { DEATH_RECORD_ID, deathUndoId } from "./titleIds";

/** What was asked and what came of it, to be said on the page. */
export type DeathNotice = DraftId &
  Death &
  DeathResult & { action: DeathAction };

export function sendDeath(
  { year, startedAt, number, date }: DraftId & Death,
  action: (formData: FormData) => Promise<DeathResult>,
) {
  const data = new FormData();
  data.set("year", String(year));
  data.set("startedAt", startedAt);
  data.set("number", String(number));
  data.set("date", date);
  // A call that never reaches the server has failed too.
  return action(data).catch((): DeathResult => ({ problem: "failed" }));
}

/** To the button the answer is about, or to the heading where it is not. */
export function focusDeathOutcome(notice: DeathNotice) {
  const { action, problem, number } = notice;
  if (problem === "undone") return focusHeading();
  const atUndo =
    action === "undo" && (problem === "changed" || problem === "failed");
  const id = atUndo ? deathUndoId(number) : DEATH_RECORD_ID;
  const button = document.getElementById(id);
  if (button) button.focus();
  else focusHeading();
}
