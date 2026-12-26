import Link from "next/link";
import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";

type Props = {
  year: number;
  /** Below another link that leads the way. */
  secondary?: boolean;
};

/** The way to a year's lists and captains, from its draft. */
export function CaptainLink({ year, secondary = false }: Props) {
  return (
    <Link
      href={`/seasons/${year}`}
      prefetch={false}
      className={secondary ? styles.secondary : styles.button}
    >
      <Icon name="captain" />
      {messages.captain.heading(year)}
    </Link>
  );
}
