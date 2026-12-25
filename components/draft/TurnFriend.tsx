import type { OrderPlayer } from "@/lib/draft/draftState";
import styles from "./draft.module.css";
import { PlayerIdentity } from "./PlayerIdentity";

type Props = { label: string; player: OrderPlayer };

/** A friend the turn line names: a label, then picture and name. */
export function TurnFriend({ label, player }: Props) {
  return (
    <p className={styles.starter}>
      <span>{label}</span>
      {/* Together, so that a long name never leaves its picture. */}
      <span className={styles.who}>
        <PlayerIdentity player={player} />
      </span>
    </p>
  );
}
