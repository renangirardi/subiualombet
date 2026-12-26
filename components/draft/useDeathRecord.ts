import { useEffect, useRef, useState, useTransition } from "react";
import type { Death, DeathResult } from "@/lib/draft/death";
import type { DraftId } from "@/lib/draft/draftState";
import { focusDeathOutcome, sendDeath, type DeathNotice } from "./deathCalls";
import { DEATH_RECORD_ID, DEATH_SAVE_ID } from "./titleIds";

type Action = (formData: FormData) => Promise<DeathResult>;
/** Run once the render that asked for it is on the page. */
type Focus = { move: () => void; onlyIfLost: boolean };

function useFocusRequest() {
  const [request, setRequest] = useState<Focus | null>(null);
  useEffect(() => {
    if (!request) return;
    if (request.onlyIfLost && document.activeElement !== document.body) return;
    request.move();
  }, [request]);
  return (move: () => void, onlyIfLost = false) =>
    setRequest({ move, onlyIfLost });
}

const focusId = (id: string) => () => document.getElementById(id)?.focus();

/**
 * The dialog that records a death. It stays open when the recording fails. It
 * may be closed with the call still on its way: `pending` then stays true.
 */
export function useDeathRecord(
  action: Action,
  onAnswer: (notice: DeathNotice) => void,
) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  // Read by the answer, which may arrive after the dialog has closed.
  const isOpen = useRef(false);
  const focus = useFocusRequest();

  function show() {
    isOpen.current = true;
    setFailed(false);
    setOpen(true);
  }

  function hide() {
    isOpen.current = false;
    setOpen(false);
  }

  function settle(notice: DeathNotice) {
    const late = !isOpen.current;
    if (notice.problem === "failed" && !late) {
      setFailed(true);
      return focus(focusId(DEATH_SAVE_ID));
    }
    hide();
    onAnswer(notice);
    focus(() => focusDeathOutcome(notice), late);
  }

  function save(target: DraftId & Death) {
    if (pending) return;
    setFailed(false);
    startTransition(async () => {
      const { problem } = await sendDeath(target, action);
      const notice = { ...target, action: "record" as const, problem };
      // Marked again, so that it lands with the page the action sent.
      startTransition(() => settle(notice));
    });
  }

  function back() {
    // The dialog's own `close` event may follow an answer that closed it.
    if (!isOpen.current) return;
    hide();
    focus(focusId(DEATH_RECORD_ID));
  }

  return { open, failed, pending, show, save, back };
}
