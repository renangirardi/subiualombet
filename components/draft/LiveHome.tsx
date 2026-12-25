"use client";

import { useLayoutEffect, useReducer } from "react";
import { useLiveHome } from "@/hooks/useLiveHome";
import type {
  DraftState,
  StartResult,
  UndoResult,
} from "@/lib/draft/draftState";
import { DraftSection } from "./DraftSection";
import { focusHomeHeading } from "./focusHeading";
import { HomeAnnouncer } from "./HomeAnnouncer";
import { LiveNotice } from "./LiveNotice";
import { useHomeActions } from "./useHomeActions";
import { DialogReport } from "./useReportDialog";
import { useUpdateFocus } from "./useUpdateFocus";

type Props = {
  /** A new object with every page the server sends. */
  state: DraftState;
  startAction: (formData: FormData) => Promise<StartResult>;
  undoAction: (formData: FormData) => Promise<UndoResult>;
};

/** The draft section of `/`, following the draft by itself. */
export function LiveHome({ state: page, ...actions }: Props) {
  const { remember, restore } = useUpdateFocus(focusHomeHeading);
  const live = useLiveHome(page, remember);
  const { state, notice, duringCall } = live;
  useLayoutEffect(restore, [state, notice, restore]);
  const { start, undo, answers } = useHomeActions({
    state,
    duringCall,
    ...actions,
  });
  const [open, report] = useReducer(
    (count: number, change: 1 | -1) => count + change,
    0,
  );

  return (
    <DialogReport value={report}>
      <LiveNotice
        notice={notice}
        onResume={live.resume}
        focusAfterResume={focusHomeHeading}
      />
      <DraftSection state={state} startAction={start} undoAction={undo} />
      <HomeAnnouncer
        state={state}
        notice={notice}
        held={open > 0}
        answers={answers}
      />
    </DialogReport>
  );
}
