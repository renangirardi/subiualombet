"use client";

import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import { usePickControls } from "./PickProvider";

/** What went wrong with the last pick, if anything. */
export function PickMessage({ id }: { id?: string }) {
  const { problem } = usePickControls();
  if (!problem) return null;
  return (
    <p id={id} role="alert" className={styles.message}>
      {messages.pick.problems[problem]}
    </p>
  );
}
