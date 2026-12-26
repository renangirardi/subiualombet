"use client";

import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import own from "./pickList.module.css";

/** In the place of the names that did not come. */
export function PickLoadFailure({ onRetry }: { onRetry: () => void }) {
  const text = messages.pick.list;
  return (
    <div className={own.offer}>
      <p role="alert" className={styles.message}>
        {text.loadFailed}
      </p>
      <button type="button" className={styles.button} onClick={onRetry}>
        <Icon name="resume" />
        {text.retry}
      </button>
    </div>
  );
}
