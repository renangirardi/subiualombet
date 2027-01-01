"use client";

import { extraRoundMessages } from "@/lib/messages/extraRoundMessages";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import { usePickControls } from "./PickProvider";

const PROBLEMS = {
  ...messages.pick.problems,
  ...extraRoundMessages.pickProblems,
};

/** What went wrong with the last pick, if anything. */
export function PickMessage() {
  const { problem } = usePickControls();
  if (!problem) return null;
  return (
    <p role="alert" className={styles.message}>
      {PROBLEMS[problem]}
    </p>
  );
}
