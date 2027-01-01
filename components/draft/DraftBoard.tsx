import type { OrderPlayer } from "@/lib/draft/draftState";
import {
  boardRounds,
  INITIAL_TURNS,
  nextTurn,
  type ExtraRounds,
} from "@/lib/draft/turnPosition";
import { messages } from "@/lib/messages/messages";
import { BackLink } from "./BackLink";
import { CaptainLink } from "./CaptainLink";
import { CorrectionDialog } from "./CorrectionDialog";
import { CorrectionMessage } from "./CorrectionMessage";
import styles from "./draft.module.css";
import { DraftRound } from "./DraftRound";
import { PickButton } from "./PickButton";
import { PickMessage } from "./PickMessage";
import { TurnLine } from "./TurnLine";

type Props = ExtraRounds & {
  year: number;
  startedAt: string;
  players: OrderPlayer[];
  /** The saved names, in turn order. */
  picks: string[];
  /** Whether the friend looking is the one to pick. */
  onTurn: boolean;
  /** The place of the friend looking, or none for who is not a player. */
  ownPosition?: number | null;
};

/** A year's draft turn by turn, with the button of the friend on turn. */
export function DraftBoard(props: Props) {
  const { year, startedAt, players, picks, onTurn } = props;
  const { ownPosition = null, extraRounds, extraClosed } = props;
  const extra = { extraRounds, extraClosed };
  const turn = nextTurn(picks.length, extra);
  const picking = onTurn && turn !== null;
  return (
    <>
      <h1>{messages.board.heading(year)}</h1>
      <div className={styles.part}>
        <TurnLine
          players={players}
          picked={picks.length}
          onTurn={onTurn}
          {...extra}
        />
        <CorrectionMessage startedAt={startedAt} />
        {!picking && <PickMessage />}
        {turn && <p>{messages.board.snake}</p>}
        {picking && (
          <PickButton
            // Another turn or draft gets another, with an empty search.
            key={`${startedAt} ${turn.number}`}
            year={year}
            startedAt={startedAt}
            number={turn.number}
            picks={picks}
          />
        )}
        {picks.length >= INITIAL_TURNS && <CaptainLink year={year} />}
        <BackLink />
      </div>
      <div className={styles.draft}>
        {boardRounds(picks.length, extra).map((round) => (
          <DraftRound
            key={round.number}
            draft={{ year, startedAt }}
            ownPosition={ownPosition}
            round={round}
            players={players}
            picks={picks}
          />
        ))}
      </div>
      <CorrectionDialog startedAt={startedAt} picks={picks} />
    </>
  );
}
