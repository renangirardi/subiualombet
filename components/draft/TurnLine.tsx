import type { OrderPlayer } from "@/lib/draft/draftState";
import { nextTurn, turnPosition } from "@/lib/draft/turnPosition";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import own from "./pick.module.css";
import { PlayerIdentity } from "./PlayerIdentity";
import { TURN_LINE_ID } from "./titleIds";

type Props = { players: OrderPlayer[]; picked: number; onTurn: boolean };

function Friend({ label, player }: { label: string; player: OrderPlayer }) {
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

/** Whose turn it is, or that the draft is over. */
export function TurnLine({ players, picked, onTurn }: Props) {
  const turn = nextTurn(picked);
  const at = (position: number) =>
    players.find((each) => each.position === position)!;
  return (
    // Focusable by script: focus lands here after a pick.
    <div id={TURN_LINE_ID} tabIndex={-1} className={own.turn}>
      {!turn && <p>{messages.board.over}</p>}
      {onTurn && <p>{messages.board.yourTurn}</p>}
      {turn && picked === 0 && (
        <Friend label={messages.board.starts} player={at(turnPosition(1))} />
      )}
      {turn && picked > 0 && !onTurn && (
        <Friend label={messages.board.turnOf} player={at(turn.position)} />
      )}
    </div>
  );
}
