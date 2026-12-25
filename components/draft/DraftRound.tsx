import type { OrderPlayer } from "@/lib/draft/draftState";
import type { Round } from "@/lib/draft/turnPosition";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import { PlayerIdentity } from "./PlayerIdentity";

type Props = { round: Round; players: OrderPlayer[]; picks: string[] };

export function DraftRound({ round, players, picks }: Props) {
  const titleId = `draft-round-${round.number}`;
  const first = round.turns[0].number;
  return (
    <div className={styles.part}>
      <div className={styles.roundTitle}>
        <h2 id={titleId}>{messages.board.round(round.number)}</h2>
        {round.reversed && <p>{messages.board.reversed}</p>}
      </div>
      <ol
        className={`${styles.order} ${styles.turns}`}
        aria-labelledby={titleId}
        start={first}
        // The stylesheet draws the numbers, so it is told where to begin.
        style={{ counterReset: `place ${first - 1}` }}
      >
        {round.turns.map(({ number, position }) => (
          <li key={number}>
            <PlayerIdentity
              player={players.find((each) => each.position === position)!}
              pick={picks[number - 1]}
            />
          </li>
        ))}
      </ol>
    </div>
  );
}
