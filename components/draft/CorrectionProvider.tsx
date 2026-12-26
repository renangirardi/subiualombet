"use client";

import { createContext, useContext, type ReactNode } from "react";
import {
  useCorrection,
  type CorrectionAnswer,
  type LiveDraftShown,
} from "./useCorrection";

type CorrectionControls = ReturnType<typeof useCorrection>;

// Without a provider the board only shows.
const CorrectionContext = createContext<CorrectionControls>({
  editing: null,
  chosen: null,
  problem: null,
  setProblem: () => {},
  notice: null,
  pending: false,
  open: () => {},
  choose: () => {},
  save: () => {},
  back: () => {},
});

export const useCorrectionControls = () => useContext(CorrectionContext);

type Props = {
  action: (formData: FormData) => Promise<CorrectionAnswer>;
  /** What the page shows, on one that changes by itself. */
  shown?: LiveDraftShown;
  children: ReactNode;
};

/**
 * The corrections on a draft's page. It goes around the board, so that what is
 * left to say outlives a board that an undo removed.
 */
export function CorrectionProvider({ action, shown, children }: Props) {
  const correction = useCorrection(action, shown);
  return <CorrectionContext value={correction}>{children}</CorrectionContext>;
}
