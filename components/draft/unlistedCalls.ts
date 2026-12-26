import type { DraftId } from "@/lib/draft/draftState";
import {
  samePerson,
  type UnlistedDeath,
  type UnlistedResult,
} from "@/lib/draft/unlistedDeath";
import { focusHeading } from "./focusHeading";
import { UNLISTED_RECORD_ID } from "./titleIds";

export type UnlistedTarget = DraftId & UnlistedDeath;

/** What was asked and what came of it, to be said in the section. */
export type UnlistedNotice = UnlistedTarget &
  UnlistedResult & { action: "record" | "undo" };

export function sendUnlisted(
  { year, startedAt, name, date }: UnlistedTarget,
  action: (formData: FormData) => Promise<UnlistedResult>,
) {
  const data = new FormData();
  data.set("year", String(year));
  data.set("startedAt", startedAt);
  data.set("name", name);
  data.set("date", date);
  // A call that never reaches the server has failed too.
  return action(data).catch((): UnlistedResult => ({ problem: "failed" }));
}

/**
 * The "Desfazer" of this person, however the record on the page spells the name.
 * A name may have spaces, so it cannot be an element's id.
 */
export function findUnlistedUndo(name: string) {
  const buttons = document.querySelectorAll<HTMLElement>(
    "[data-unlisted-undo]",
  );
  return Array.from(buttons).find((button) =>
    samePerson(button.dataset.unlistedUndo!, name),
  );
}

/** To the button the answer is about, or to the heading where it is not. */
export function focusUnlistedOutcome(notice: UnlistedNotice) {
  const { action, problem, name } = notice;
  if (problem === "undone") return focusHeading();
  const atUndo =
    action === "undo" && (problem === "changed" || problem === "failed");
  const button = atUndo
    ? findUnlistedUndo(name)
    : document.getElementById(UNLISTED_RECORD_ID);
  if (button) button.focus();
  else focusHeading();
}
