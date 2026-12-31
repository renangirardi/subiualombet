import { useLayoutEffect, useRef, useState } from "react";
import type { CorrectionResult, PickResult } from "@/lib/draft/draftState";
import { showsPick, type Shown } from "@/lib/draft/liveBoard";
import type { AddNamesResult } from "@/lib/names/nameSaving";
import type { CorrectionAnswer } from "./useCorrection";

type Action<Result> = (formData: FormData) => Promise<Result>;

type Options = {
  board: Shown;
  duringCall: <Result>(call: () => Promise<Result>) => Promise<Result>;
  pickAction: Action<PickResult>;
  correctAction: Action<CorrectionResult>;
  namesAction: Action<AddNamesResult>;
};

const read = (data: FormData) => ({
  startedAt: String(data.get("startedAt")),
  number: Number(data.get("number")),
  name: String(data.get("name")),
});

const keyOf = (startedAt: string, number: number, name: string) =>
  JSON.stringify([startedAt, number, name]);

/** The picks this page sent: what it saved is not announced. */
function createOwnSaves() {
  const sent = new Set<string>();
  return {
    add: (pick: ReturnType<typeof read>) =>
      void sent.add(keyOf(pick.startedAt, pick.number, pick.name)),
    has: (startedAt: string, number: number, name: string) =>
      sent.has(keyOf(startedAt, number, name)),
  };
}

/**
 * The server actions on a page that changes by itself. A `failed` for a name the
 * screen already shows in that turn was saved: its answer got lost.
 */
export function useLiveActions(options: Options) {
  const { board, duringCall, pickAction, correctAction } = options;
  const [ownSaves] = useState(createOwnSaves);
  // Read when an answer arrives, which may be renders later.
  const shown = useRef(board);
  useLayoutEffect(() => {
    shown.current = board;
  }, [board]);

  const answerOf = <Result extends { problem: unknown }>(
    action: Action<Result>,
    data: FormData,
  ) =>
    duringCall(() =>
      // A call that never reaches the server is a failed one.
      action(data).catch(() => ({ problem: "failed" as const })),
    );

  async function pick(data: FormData): Promise<PickResult> {
    const asked = read(data);
    ownSaves.add(asked);
    const answer = await answerOf(pickAction, data);
    const lost = answer.problem === "failed" && showsPick(shown.current, asked);
    return lost ? { problem: null } : answer;
  }

  async function correct(data: FormData): Promise<CorrectionAnswer> {
    const asked = read(data);
    const answer = await answerOf(correctAction, data);
    const { problem } = answer;
    const refusal =
      problem === "name_taken" ||
      problem === "not_registered" ||
      problem === "already_dead";
    if (problem !== "failed" && !refusal) return answer;
    if (problem === "failed" && showsPick(shown.current, asked)) {
      return { problem: null };
    }
    const current = { ...asked, name: String(data.get("current")) };
    const sameDraft = shown.current?.startedAt === asked.startedAt;
    const outdated = sameDraft && !showsPick(shown.current, current);
    return { problem, outdated };
  }

  /** Registering from the list: its answer may bring a page too. */
  const register = (data: FormData): Promise<AddNamesResult> =>
    answerOf(options.namesAction, data);

  return { pick, correct, register, ownSave: ownSaves.has };
}
