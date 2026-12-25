"use client";

import { Icon } from "@/components/art/Icon";
import type { Notice } from "@/hooks/seasonPoller";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import { focusTurnLine } from "./focusHeading";
import own from "./live.module.css";
import { noticeText } from "./useAnnouncement";

type Props = {
  notice: Notice;
  onResume: () => void;
  /** Where focus goes from the resume button. */
  focusAfterResume?: () => void;
};

/**
 * That the page may be behind. It has no live role, since
 * the announcer reads it out.
 */
export function LiveNotice(props: Props) {
  const { notice, onResume, focusAfterResume = focusTurnLine } = props;
  if (!notice) return null;
  return (
    <div className={`${styles.message} ${own.notice}`}>
      {noticeText(notice).map((sentence) => (
        <p key={sentence}>{sentence}</p>
      ))}
      {notice === "paused" && (
        <button
          type="button"
          className={styles.secondary}
          onClick={() => {
            // Before the button goes.
            focusAfterResume();
            onResume();
          }}
        >
          <Icon name="resume" />
          {messages.live.resume}
        </button>
      )}
    </div>
  );
}
