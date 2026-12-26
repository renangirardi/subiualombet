import { useRef, useState, useTransition } from "react";
import { useFocusRequest } from "./useFocusRequest";

const focusId = (id: string) => () => document.getElementById(id)?.focus();

type Options<Target, Problem> = {
  /** The call to the server. It never rejects. */
  send: (target: Target) => Promise<{ problem: Problem | null }>;
  /**
   * Where focus goes, inside the dialog, for a problem that keeps it open, as
   * filled. Null for an answer that closes it.
   */
  keptFocus: (problem: Problem | null) => string | null;
  /** The button that opens the dialog. */
  openerId: string;
  /** An answer that does not stay in the dialog. */
  onAnswer: (target: Target, problem: Problem | null) => void;
  focusOutcome: (target: Target, problem: Problem | null) => void;
};

/**
 * A dialog that records, and the call behind it. It may be closed with the call
 * still on its way: `pending` then stays true. `kept` is the problem said inside.
 */
export function useRecordDialog<Target, Problem>(
  options: Options<Target, Problem>,
) {
  const [open, setOpen] = useState(false);
  const [kept, setKept] = useState<Problem | null>(null);
  const [pending, startTransition] = useTransition();
  // Read by the answer, which may arrive after the dialog has closed.
  const isOpen = useRef(false);
  const focus = useFocusRequest();

  function show() {
    isOpen.current = true;
    setKept(null);
    setOpen(true);
  }

  function hide() {
    isOpen.current = false;
    setOpen(false);
  }

  function settle(target: Target, problem: Problem | null) {
    const late = !isOpen.current;
    const stay = options.keptFocus(problem);
    if (stay && !late) {
      setKept(problem);
      return focus({ move: focusId(stay) });
    }
    hide();
    options.onAnswer(target, problem);
    const move = () => options.focusOutcome(target, problem);
    focus({ move, onlyIfLost: late });
  }

  function save(target: Target) {
    if (pending) return;
    setKept(null);
    startTransition(async () => {
      const { problem } = await options.send(target);
      // Marked again, so that it lands with the page the action sent.
      startTransition(() => settle(target, problem));
    });
  }

  function back() {
    // The dialog's own `close` event may follow an answer that closed it.
    if (!isOpen.current) return;
    hide();
    focus({ move: focusId(options.openerId) });
  }

  return { open, kept, pending, show, save, back };
}
