import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import type { CorrectionResult, DraftId } from "@/lib/draft/draftState";
import { cleanPickName } from "@/lib/draft/pickName";
import {
  CORRECTION_FIELD_ID,
  CORRECTION_SAVE_ID,
  correctButtonId,
  TURN_LINE_ID,
} from "./titleIds";
import { focusTurnLine } from "./focusHeading";
import { useMessageLife } from "./useMessageLife";

/**
 * `outdated`: the saved name changed while the call was on its way, so that is
 * what a refusal says.
 */
export type CorrectionAnswer = CorrectionResult & { outdated?: boolean };
type Action = (formData: FormData) => Promise<CorrectionAnswer>;
type Answered = NonNullable<CorrectionResult["problem"]>;

/** The pick being corrected. */
export type CorrectionTarget = DraftId & { number: number };
export type CorrectionProblem = Answered | "no_letter" | "too_long";
/** What to tell outside the dialog, once it has closed. */
export type CorrectionNotice = CorrectionTarget & { problem: Answered };

type Focus = { id: string; onlyIfLost?: boolean; preventScroll?: boolean };
/** What the page shows, on one that changes by itself. */
export type LiveDraftShown = { startedAt: string | null; turn: string };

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
  return action(data).catch((): CorrectionAnswer => ({ problem: "failed" }));
}

/** Moves focus once the render that asked for it is on the page. */
function useFocusRequest() {
  const [request, setRequest] = useState<Focus | null>(null);
  useEffect(() => {
    if (!request) return;
    if (request.onlyIfLost && document.activeElement !== document.body) return;
    const options = { preventScroll: request.preventScroll };
    const target = document.getElementById(request.id);
    // A button that left the page gives way to the turn line.
    if (target) target.focus(options);
    else focusTurnLine(options);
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
  // A draft that left the page with its dialog open: all is said about it.
  const gone = useRef<string | null>(null);

  function show(target: CorrectionTarget) {
    open.current = true;
    // No call is on its way here, so no answer about that draft is left.
    gone.current = null;
    setNotice(null);
    setProblem(null);
    setEditing(target);
  }

  function hide() {
    open.current = false;
    setEditing(null);
    setProblem(null);
  }

  function settle(target: CorrectionTarget, answer: CorrectionAnswer) {
    if (gone.current === target.startedAt) return;
    const late = !open.current;
    const result = answer.problem;
    const said = result && answer.outdated ? "changed" : result;
    const stays =
      result === "name_taken" || result === "changed" || result === "failed";
    if (stays && !late) {
      setProblem(said);
      const id = result === "failed" ? CORRECTION_SAVE_ID : CORRECTION_FIELD_ID;
      return focus({ id });
    }
    hide();
    if (said) setNotice({ ...target, problem: said });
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

  /** The draft of the open dialog is gone: as the answer `undone`. */
  function vanish(target: CorrectionTarget) {
    gone.current = target.startedAt;
    hide();
    setNotice({ ...target, problem: "undone" });
    focus({ id: TURN_LINE_ID, preventScroll: true });
  }

  const state = { editing, problem, setProblem, notice, setNotice };
  return { ...state, show, settle, back, vanish };
}

/**
 * The correction of a pick's name, in a dialog that stays open on a problem. It
 * may be closed with the call still on its way: `pending` then stays true and
 * nothing else is opened or sent.
 */
export function useCorrection(action: Action, shown?: LiveDraftShown) {
  const state = useCorrectionState();
  const { editing, setProblem, show, settle, back, vanish } = state;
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

  const startedAt = shown?.startedAt;
  useLayoutEffect(() => {
    if (startedAt === undefined || !editing) return;
    if (editing.startedAt !== startedAt) vanish(editing);
  });

  const { problem, notice, setNotice } = state;
  // A late message below a corrected name stays; `undone` goes with the turn.
  useMessageLife(notice?.problem === "undone", shown?.turn, () =>
    setNotice(null),
  );

  return { editing, problem, setProblem, notice, pending, open, save, back };
}
