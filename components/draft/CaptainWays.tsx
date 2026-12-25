import Link from "next/link";
import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import { BackLink } from "./BackLink";
import styles from "./draft.module.css";

/** Where the captains' page leads: the year's draft, if any, and `/`. */
export function CaptainWays({ draftYear }: { draftYear: number | null }) {
  return (
    <div className={styles.part}>
      {draftYear !== null && (
        <Link
          href={`/seasons/${draftYear}/draft`}
          prefetch={false}
          className={styles.secondary}
        >
          <Icon name="board" />
          {messages.draft.openBoard(draftYear)}
        </Link>
      )}
      <BackLink />
    </div>
  );
}
