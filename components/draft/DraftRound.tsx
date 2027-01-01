import type { DraftId, OrderPlayer } from "@/lib/draft/draftState";
import { INITIAL_ROUNDS, type BoardRound } from "@/lib/draft/turnPosition";
import { extraRoundMessages } from "@/lib/messages/extraRoundMessages";
import { messages } from "@/lib/messages/messages";
import { roundMessages } from "@/lib/messages/roundMessages";
import styles from "./draft.module.css";
import { PlayerIdentity } from "./PlayerIdentity";
import { TurnCorrection } from "./TurnCorrection";

type Props = {
  draft: DraftId;
  round: BoardRound;
  players: OrderPlayer[];
  picks: string[];
  /** The place of the friend looking, who may correct its picks. */
  ownPosition: number | null;
};

export function DraftRound(props: Props) {
  const { draft, round, players, picks, ownPosition } = props;
  const titleId = `draft-round-${round.number}`;
  const first = round.turns[0].number;
  const current = round.state === "current";
  return (
    <div className={current ? `${styles.part} ${styles.current}` : styles.part}>
      {current && <p>{roundMessages.current}</p>}
      {round.state === "finished" && <p>{roundMessages.finished}</p>}
      <div className={styles.roundTitle}>
        <h2 id={titleId} aria-current={current || undefined}>
          {messages.board.round(round.number)}
        </h2>
        {round.number > INITIAL_ROUNDS && <p>{extraRoundMessages.mark}</p>}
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
            >
              {position === ownPosition && picks[number - 1] !== undefined && (
                <TurnCorrection
                  {...draft}
                  number={number}
                  name={picks[number - 1]}
                />
              )}
            </PlayerIdentity>
          </li>
        ))}
      </ol>
    </div>
  );
}
