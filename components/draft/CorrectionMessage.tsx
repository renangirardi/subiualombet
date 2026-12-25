"use client";

import { messages } from "@/lib/messages/messages";
import { useCorrectionControls } from "./CorrectionProvider";
import styles from "./draft.module.css";

/** Below the turn line: the draft of a correction is gone, and this is newer. */
export function CorrectionMessage({ startedAt }: { startedAt: string }) {
  const { notice } = useCorrectionControls();
  if (notice?.problem !== "undone" || notice.startedAt === startedAt) {
    return null;
  }
  return (
    <p role="alert" className={styles.message}>
      {messages.correction.problems.undone}
    </p>
  );
}
