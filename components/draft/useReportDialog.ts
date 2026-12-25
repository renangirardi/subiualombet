import { createContext, useContext, useLayoutEffect } from "react";

/** Told when a confirmation opens (1) and closes (-1); nobody, unless live. */
export const DialogReport = createContext<(change: 1 | -1) => void>(() => {});

export function useReportDialog(open: boolean) {
  const report = useContext(DialogReport);
  useLayoutEffect(() => {
    if (!open) return;
    report(1);
    return () => report(-1);
  }, [open, report]);
}
