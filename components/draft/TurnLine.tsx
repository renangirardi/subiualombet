import type { OrderPlayer } from "@/lib/draft/draftState";
import { endNews } from "@/lib/draft/describeChange";
import {
  nextTurn,
  turnPosition,
  type ExtraRounds,
} from "@/lib/draft/turnPosition";
import { messages } from "@/lib/messages/messages";
import own from "./pick.module.css";
import { TURN_LINE_ID } from "./titleIds";
import { TurnFriend } from "./TurnFriend";
import { turnText } from "./useAnnouncement";

type Props = ExtraRounds & {
  players: OrderPlayer[];
  picked: number;
  onTurn: boolean;
};

/** Whose turn it is, or why no turn is pending. */
export function TurnLine(props: Props) {
  const { players, picked, onTurn } = props;
  const turn = nextTurn(picked, props);
  const at = (position: number) =>
    players.find((each) => each.position === position)!;
  return (
    // Focusable by script: focus lands here after a pick.
    <div id={TURN_LINE_ID} tabIndex={-1} className={own.turn}>
      {!turn && <p>{turnText(endNews(picked, props))}</p>}
      {onTurn && <p>{messages.board.yourTurn}</p>}
      {turn && picked === 0 && (
        <TurnFriend
          label={messages.board.starts}
          player={at(turnPosition(1))}
        />
      )}
      {turn && picked > 0 && !onTurn && (
        <TurnFriend label={messages.board.turnOf} player={at(turn.position)} />
      )}
    </div>
  );
}
