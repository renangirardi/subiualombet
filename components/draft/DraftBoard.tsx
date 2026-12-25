import type { OrderPlayer } from "@/lib/draft/draftState";
import { draftRounds, turnPosition } from "@/lib/draft/turnPosition";
import { messages } from "@/lib/messages/messages";
import { BackLink } from "./BackLink";
import styles from "./draft.module.css";
import { DraftRound } from "./DraftRound";
import { PlayerIdentity } from "./PlayerIdentity";

type Props = { year: number; players: OrderPlayer[] };

/** A year's draft turn by turn. It only shows: nothing here changes it. */
export function DraftBoard({ year, players }: Props) {
  const starter = players.find((each) => each.position === turnPosition(1))!;
  return (
    <>
      <h1>{messages.board.heading(year)}</h1>
      <div className={styles.part}>
        <p className={styles.starter}>
          <span>{messages.board.starts}</span>
          {/* Together, so that a long name never leaves its picture. */}
          <span className={styles.who}>
            <PlayerIdentity player={starter} />
          </span>
        </p>
        <p>{messages.board.snake}</p>
        <BackLink />
      </div>
      <div className={styles.draft}>
        {draftRounds().map((round) => (
          <DraftRound key={round.number} round={round} players={players} />
        ))}
      </div>
    </>
  );
}
