import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import type { CorrectionResult, DraftId } from "@/lib/draft/draftState";
import {
  CORRECTION_BACK_ID,
  CORRECTION_SAVE_ID,
  correctButtonId,
  TURN_LINE_ID,
} from "./titleIds";
import { focusTurnLine } from "./focusHeading";
import { useFocusRequest, type FocusRequest } from "./useFocusRequest";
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
export type CorrectionProblem = Answered;
/** What to tell outside the dialog, once it has closed. */
export type CorrectionNotice = CorrectionTarget & { problem: Answered };

/** The answers that keep an open dialog open. */
const STAYS_OPEN: unknown[] = [
  "name_taken",
  "changed",
  "not_registered",
  "already_dead",
  "failed",
];

type Focus = { id: string; onlyIfLost?: boolean; preventScroll?: boolean };
/** What the page shows, on one that changes by itself. */
export type LiveDraftShown = { startedAt: string | null; picked: number };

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

function focusAt({ id, onlyIfLost, preventScroll }: Focus): FocusRequest {
  const move = () => {
    const options = { preventScroll };
    const target = document.getElementById(id);
    // A button that left the page gives way to the turn line.
    if (target) target.focus(options);
    else focusTurnLine(options);
  };
  return { move, onlyIfLost };
}

/** What the dialog is about, what it says and what is left to say after it. */
function useDialogState() {
  const [editing, setEditing] = useState<CorrectionTarget | null>(null);
  // Null while the list is open; then the new name, which the confirmation asks.
  const [chosen, setChosen] = useState<string | null>(null);
  const [problem, setProblem] = useState<CorrectionProblem | null>(null);
  const [notice, setNotice] = useState<CorrectionNotice | null>(null);
  const request = useFocusRequest();
  const focus = (to: Focus) => request(focusAt(to));
  // Read by the answer, which may arrive after the dialog has closed.
  const open = useRef(false);
  // What the latest dialog was about, open or not.
  const latest = useRef<CorrectionTarget | null>(null);

  function show(target: CorrectionTarget) {
    open.current = true;
    latest.current = target;
    setNotice(null);
    setProblem(null);
    setChosen(null);
    setEditing(target);
  }

  function hide() {
    open.current = false;
    setEditing(null);
    setChosen(null);
    setProblem(null);
  }

  // One function for good: the list of names is memoized with it.
  const choose = useCallback((name: string) => {
    if (open.current) setChosen(name);
  }, []);

  const state = { editing, chosen, problem, setProblem, notice, setNotice };
  return { ...state, focus, open, latest, show, hide, choose };
}

/** The same, and what an answer or the page does to it. */
function useCorrectionState() {
  const dialog = useDialogState();
  const { editing, setProblem, setNotice, focus, open, latest, hide } = dialog;
  // The draft that left the page with its dialog open.
  const gone = useRef<CorrectionTarget | null>(null);
  // The correction whose pick left the page.
  const dropped = useRef<CorrectionTarget | null>(null);

  function settle(target: CorrectionTarget, answer: CorrectionAnswer) {
    if (gone.current === target) return;
    // Nothing to say about a pick that left, unless the draft is gone too.
    if (dropped.current === target && answer.problem !== "undone") return;
    const late = !open.current;
    const result = answer.problem;
    const said = result && answer.outdated ? "changed" : result;
    const stays = STAYS_OPEN.includes(result);
    if (stays && !late) {
      setProblem(said);
      const id = result === "failed" ? CORRECTION_SAVE_ID : CORRECTION_BACK_ID;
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
    gone.current = target;
    hide();
    setNotice({ ...target, problem: "undone" });
    focus({ id: TURN_LINE_ID, preventScroll: true });
  }

  /** The pick left the page: its correction is over, with nothing to say. */
  function drop(left: (turn: CorrectionTarget) => boolean) {
    const target = latest.current;
    if (!target || !left(target)) return;
    dropped.current = target;
    if (!open.current) return;
    hide();
    focus({ id: TURN_LINE_ID, preventScroll: true });
  }

  return { ...dialog, settle, back, vanish, drop };
}

/** Ends what is about a draft or a pick that is no longer on the page. */
function useLeftPage(
  state: ReturnType<typeof useCorrectionState>,
  shown: LiveDraftShown | undefined,
) {
  const { editing, notice, setNotice, vanish, drop } = state;
  useLayoutEffect(() => {
    if (!shown) return;
    const { startedAt, picked } = shown;
    if (editing && editing.startedAt !== startedAt) return vanish(editing);
    const left = (turn: CorrectionTarget) =>
      turn.startedAt === startedAt && turn.number > picked;
    drop(left);
    if (notice && notice.problem !== "undone" && left(notice)) setNotice(null);
  });
}

/**
 * The correction of a pick's name: the list, then the confirmation, which stays
 * open on a problem. It may be closed with the call still on its way: `pending`
 * then stays true and nothing else is opened or sent.
 */
export function useCorrection(action: Action, shown?: LiveDraftShown) {
  const state = useCorrectionState();
  const { editing, chosen, setProblem, show, settle, back } = state;
  const [pending, startTransition] = useTransition();

  function open(target: CorrectionTarget) {
    if (!pending) show(target);
  }

  /** `current` is the saved name on screen. */
  function save(current: string) {
    if (pending || !editing || chosen === null) return;
    if (chosen === current) return back();
    setProblem(null);
    startTransition(async () => {
      const answer = await send(editing, current, chosen, action);
      // Marked again, so that it lands with the page the action sent.
      startTransition(() => settle(editing, answer));
    });
  }

  useLeftPage(state, shown);

  const { problem, notice, setNotice, choose } = state;
  // A late message below a corrected name stays; `undone` goes with the turn.
  const turn = shown && `${shown.startedAt} ${shown.picked}`;
  useMessageLife(notice?.problem === "undone", turn, () => setNotice(null));

  const dialog = { editing, chosen, problem, setProblem, notice, pending };
  return { ...dialog, open, choose, save, back };
}
