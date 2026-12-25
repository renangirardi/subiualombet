import { FriendAvatar } from "@/components/art/FriendAvatar";
import type { OrderPlayer } from "@/lib/draft/draftState";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import { ORDER_TITLE_ID } from "./titleIds";

type Props = { year: number; players: OrderPlayer[] };

export function DraftOrder({ year, players }: Props) {
  return (
    <section className={styles.part} aria-labelledby={ORDER_TITLE_ID}>
      {/* Focusable by script: focus lands here after a start. */}
      <h2 id={ORDER_TITLE_ID} tabIndex={-1}>
        {messages.draft.orderHeading(year)}
      </h2>
      <ol className={styles.order}>
        {players.map((player) => (
          <li key={player.position}>
            <FriendAvatar
              listPosition={player.listPosition}
              name={player.name}
              photoUrl={player.imageUrl}
            />
            <span>{player.name || messages.draft.nameless}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
