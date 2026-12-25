import Link from "next/link";
import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";

/** The way from the draft's page back to `/`. */
export function BackLink() {
  return (
    <Link href="/" prefetch={false} className={styles.secondary}>
      <Icon name="back" />
      {messages.board.back}
    </Link>
  );
}
