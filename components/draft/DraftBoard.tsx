import type { OrderPlayer } from "@/lib/draft/draftState";
import { draftRounds, nextTurn } from "@/lib/draft/turnPosition";
import { messages } from "@/lib/messages/messages";
import { BackLink } from "./BackLink";
import styles from "./draft.module.css";
import { DraftRound } from "./DraftRound";
import { PickField } from "./PickField";
import { PickMessage } from "./PickMessage";
import { TurnLine } from "./TurnLine";

type Props = {
  year: number;
  startedAt: string;
  players: OrderPlayer[];
  /** The saved names, in turn order. */
  picks: string[];
  /** Whether the friend looking is the one to pick. */
  onTurn: boolean;
};

/** A year's draft turn by turn, with the field of the friend on turn. */
export function DraftBoard({ year, startedAt, players, picks, onTurn }: Props) {
  const turn = nextTurn(picks.length);
  const field = onTurn && turn !== null;
  return (
    <>
      <h1>{messages.board.heading(year)}</h1>
      <div className={styles.part}>
        <TurnLine players={players} picked={picks.length} onTurn={onTurn} />
        {!field && <PickMessage />}
        {turn && <p>{messages.board.snake}</p>}
        {field && (
          <PickField
            // Another turn or draft gets another, empty field.
            key={`${startedAt} ${turn.number}`}
            year={year}
            startedAt={startedAt}
            number={turn.number}
          />
        )}
        <BackLink />
      </div>
      <div className={styles.draft}>
        {draftRounds().map((round) => (
          <DraftRound
            key={round.number}
            round={round}
            players={players}
            picks={picks}
          />
        ))}
      </div>
    </>
  );
}
