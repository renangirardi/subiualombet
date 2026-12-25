import type { OrderPlayer } from "@/lib/draft/draftState";
import { nextTurn, turnPosition } from "@/lib/draft/turnPosition";
import { messages } from "@/lib/messages/messages";
import own from "./pick.module.css";
import { TURN_LINE_ID } from "./titleIds";
import { TurnFriend } from "./TurnFriend";

type Props = { players: OrderPlayer[]; picked: number; onTurn: boolean };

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
