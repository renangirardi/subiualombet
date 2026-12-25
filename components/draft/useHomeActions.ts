import { startTransition, useLayoutEffect, useRef, useState } from "react";
import type {
  DraftState,
  StartResult,
  UndoResult,
} from "@/lib/draft/draftState";
import { readFailedUndo, showsStart } from "@/lib/draft/liveHome";

type Action<Result> = (formData: FormData) => Promise<Result>;

type Options = {
  state: DraftState;
  duringCall: <Result>(call: () => Promise<Result>) => Promise<Result>;
  startAction: Action<StartResult>;
  undoAction: Action<UndoResult>;
};

/**
 * The server actions on a `/` that changes by itself. A `failed` is read again
 * against the screen, since its answer may be what got lost. `answers` counts
 * the answered calls.
 */
export function useHomeActions(options: Options) {
  const { state, duringCall, startAction, undoAction } = options;
  const [answers, setAnswers] = useState(0);
  // Read when an answer arrives, which may be renders later.
  const shown = useRef(state);
  useLayoutEffect(() => {
    shown.current = state;
  }, [state]);

  async function call<Result>(send: () => Promise<Result>) {
    const answer = await duringCall(send);
    // A transition, so that it lands with the page the action sent.
    startTransition(() => setAnswers((count) => count + 1));
    return answer;
  }

  async function start(data: FormData): Promise<StartResult> {
    const year = Number(data.get("year"));
    const answer = await call(() =>
      // A call that never reaches the server is a failed one.
      startAction(data).catch(() => ({ failed: true })),
    );
    const done = answer.failed && showsStart(shown.current, year);
    return done ? { failed: false } : answer;
  }

  async function undo(data: FormData): Promise<UndoResult> {
    const asked = {
      year: Number(data.get("year")),
      startedAt: String(data.get("startedAt")),
    };
    const answer = await call(() =>
      undoAction(data).catch(() => ({ problem: "failed" as const })),
    );
    if (answer.problem !== "failed") return answer;
    return { problem: readFailedUndo(shown.current, asked) };
  }

  return { start, undo, answers };
}
