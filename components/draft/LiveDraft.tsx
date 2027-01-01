"use client";

import { useLayoutEffect } from "react";
import { useLiveSeason, type Page } from "@/hooks/useLiveSeason";
import type { CorrectionResult, PickResult } from "@/lib/draft/draftState";
import { turnCount } from "@/lib/draft/turnPosition";
import { Announcer } from "./Announcer";
import { CorrectionProvider } from "./CorrectionProvider";
import { DraftBoard } from "./DraftBoard";
import { LiveNotice } from "./LiveNotice";
import { NoDraft } from "./NoDraft";
import { PickProvider, type RegisterName } from "./PickProvider";
import { useLiveActions } from "./useLiveActions";
import { useUpdateFocus } from "./useUpdateFocus";

type Props = {
  year: number | null;
  page: Page;
  pickAction: (formData: FormData) => Promise<PickResult>;
  correctAction: (formData: FormData) => Promise<CorrectionResult>;
  namesAction: RegisterName;
};

/** A year's draft page, following the draft by itself. */
export function LiveDraft({ year, page, ...actions }: Props) {
  const { remember, restore } = useUpdateFocus();
  const live = useLiveSeason({ year, page, beforeChange: remember });
  const { board, notice, duringCall } = live;
  useLayoutEffect(restore, [board, notice, restore]);
  const { pick, correct, register, ownSave } = useLiveActions({
    board,
    duringCall,
    ...actions,
  });
  const startedAt = board?.startedAt ?? null;
  const picked = board?.picks.length ?? 0;
  const onTurn = board?.onTurn ?? false;
  const turns = turnCount(board?.extraRounds);

  return (
    // Around the board, so that they outlive one that an undo removed.
    <CorrectionProvider action={correct} shown={{ startedAt, picked }}>
      <PickProvider
        action={pick}
        addNames={register}
        shown={{ startedAt, picked, onTurn, turns }}
      >
        <LiveNotice notice={notice} onResume={live.resume} />
        {board ? <DraftBoard {...board} /> : <NoDraft year={year} />}
        <Announcer board={board} notice={notice} ownSave={ownSave} />
      </PickProvider>
    </CorrectionProvider>
  );
}
