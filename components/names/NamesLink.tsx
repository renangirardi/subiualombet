import Link from "next/link";
import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import styles from "../draft/draft.module.css";

/** The way from `/` to the registered names. */
export function NamesLink() {
  return (
    <Link href="/names" prefetch={false} className={styles.secondary}>
      <Icon name="names" />
      {messages.names.title}
    </Link>
  );
}
