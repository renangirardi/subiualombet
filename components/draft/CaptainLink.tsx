import Link from "next/link";
import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";

/** The way from a draft that is over to its captains. */
export function CaptainLink({ year }: { year: number }) {
  return (
    <Link href={`/seasons/${year}`} prefetch={false} className={styles.button}>
      <Icon name="captain" />
      {messages.captain.heading(year)}
    </Link>
  );
}
