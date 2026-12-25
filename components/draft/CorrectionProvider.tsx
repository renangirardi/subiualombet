"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { CorrectionResult } from "@/lib/draft/draftState";
import { useCorrection } from "./useCorrection";

type CorrectionControls = ReturnType<typeof useCorrection>;

// Without a provider the board only shows.
const CorrectionContext = createContext<CorrectionControls>({
  editing: null,
  problem: null,
  notice: null,
  pending: false,
  open: () => {},
  save: () => {},
  back: () => {},
});

export const useCorrectionControls = () => useContext(CorrectionContext);

type Props = {
  action: (formData: FormData) => Promise<CorrectionResult>;
  children: ReactNode;
};

/**
 * The corrections on a draft's page. It goes around the board, so that what is
 * left to say outlives a board that an undo removed.
 */
export function CorrectionProvider({ action, children }: Props) {
  const correction = useCorrection(action);
  return <CorrectionContext value={correction}>{children}</CorrectionContext>;
}
