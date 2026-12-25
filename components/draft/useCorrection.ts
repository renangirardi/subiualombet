import { useEffect, useRef, useState, useTransition } from "react";
import type { CorrectionResult, DraftId } from "@/lib/draft/draftState";
import { cleanPickName } from "@/lib/draft/pickName";
import {
  CORRECTION_FIELD_ID,
  CORRECTION_SAVE_ID,
  correctButtonId,
  TURN_LINE_ID,
} from "./titleIds";
import { focusHeading } from "./focusHeading";

type Action = (formData: FormData) => Promise<CorrectionResult>;
type Answered = NonNullable<CorrectionResult["problem"]>;

/** The pick being corrected. */
export type CorrectionTarget = DraftId & { number: number };
export type CorrectionProblem = Answered | "no_letter" | "too_long";
/** What to tell outside the dialog, once it has closed. */
export type CorrectionNotice = CorrectionTarget & { problem: Answered };

type Focus = { id: string; onlyIfLost?: boolean };

function send(
  { year, startedAt, number }: CorrectionTarget,
  current: string,
  name: string,
  action: Action,
) {
  const data = new FormData();
  data.set("year", String(year));
  data.set("startedAt", startedAt);
  data.set("number", String(number));
  data.set("current", current);
  data.set("name", name);
  // A call that never reaches the server is a failed correction too.
  return action(data).catch(() => ({ problem: "failed" as const }));
}

/** Moves focus once the render that asked for it is on the page. */
function useFocusRequest() {
  const [request, setRequest] = useState<Focus | null>(null);
  useEffect(() => {
    if (!request) return;
    if (request.onlyIfLost && document.activeElement !== document.body) return;
    const target = document.getElementById(request.id);
    if (target) target.focus();
    else if (request.id === TURN_LINE_ID) focusHeading();
  }, [request]);
  return setRequest;
}

/** What the dialog is about, what it says and what is left to say after it. */
function useCorrectionState() {
  const [editing, setEditing] = useState<CorrectionTarget | null>(null);
  const [problem, setProblem] = useState<CorrectionProblem | null>(null);
  const [notice, setNotice] = useState<CorrectionNotice | null>(null);
  const focus = useFocusRequest();
  // Read by the answer, which may arrive after the dialog has closed.
  const open = useRef(false);

  function show(target: CorrectionTarget) {
    open.current = true;
    setNotice(null);
    setProblem(null);
    setEditing(target);
  }

  function hide() {
    open.current = false;
    setEditing(null);
    setProblem(null);
  }

  function settle(target: CorrectionTarget, answer: CorrectionResult) {
    const late = !open.current;
    const result = answer.problem;
    const stays =
      result === "name_taken" || result === "changed" || result === "failed";
    if (stays && !late) {
      setProblem(result);
      const id = result === "failed" ? CORRECTION_SAVE_ID : CORRECTION_FIELD_ID;
      return focus({ id });
    }
    hide();
    if (result) setNotice({ ...target, problem: result });
    const id =
      result === "undone" ? TURN_LINE_ID : correctButtonId(target.number);
    focus({ id, onlyIfLost: late });
  }

  /** Closes the dialog, saving nothing more. */
  function back() {
    // The dialog's own `close` event may follow an answer that closed it.
    if (!open.current || !editing) return;
    hide();
    focus({ id: correctButtonId(editing.number) });
  }

  return { editing, problem, setProblem, notice, show, settle, back };
}

/**
 * The correction of a pick's name, in a dialog that stays open on a problem. It
 * may be closed with the call still on its way: `pending` then stays true and
 * nothing else is opened or sent.
 */
export function useCorrection(action: Action) {
  const state = useCorrectionState();
  const { editing, setProblem, show, settle, back } = state;
  const [pending, startTransition] = useTransition();

  function open(target: CorrectionTarget) {
    if (!pending) show(target);
  }

  /** `current` is the saved name on screen, and `typed` the field's text. */
  function save(current: string, typed: string) {
    if (pending || !editing) return;
    const cleaned = cleanPickName(typed);
    if (cleaned.problem !== null) return setProblem(cleaned.problem);
    if (cleaned.name === current) return back();
    setProblem(null);
    startTransition(async () => {
      const answer = await send(editing, current, cleaned.name, action);
      // Marked again, so that it lands with the page the action sent.
      startTransition(() => settle(editing, answer));
    });
  }

  const { problem, notice } = state;
  return { editing, problem, notice, pending, open, save, back };
}
