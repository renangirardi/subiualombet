import { Icon } from "@/components/art/Icon";
import Link from "next/link";
import type { OrderPlayer } from "@/lib/draft/draftState";
import { messages } from "@/lib/messages/messages";
import { CaptainLink } from "./CaptainLink";
import styles from "./draft.module.css";
import { PlayerIdentity } from "./PlayerIdentity";
import { ORDER_TITLE_ID } from "./titleIds";

type Props = {
  year: number;
  players: OrderPlayer[];
  /** Whether the draft has a pick, and so lists to go to. */
  hasPicks: boolean;
};

export function DraftOrder({ year, players, hasPicks }: Props) {
  return (
    <section className={styles.part} aria-labelledby={ORDER_TITLE_ID}>
      {/* Focusable by script: focus lands here after a start. */}
      <h2 id={ORDER_TITLE_ID} tabIndex={-1}>
        {messages.draft.orderHeading(year)}
      </h2>
      <ol className={styles.order}>
        {players.map((player) => (
          <li key={player.position}>
            <PlayerIdentity player={player} />
          </li>
        ))}
      </ol>
      {/* Not prefetched: the board is read when it is opened, never before. */}
      <Link
        href={`/seasons/${year}/draft`}
        prefetch={false}
        className={styles.button}
      >
        <Icon name="board" />
        {messages.draft.openBoard(year)}
      </Link>
      {hasPicks && <CaptainLink year={year} secondary />}
    </section>
  );
}
