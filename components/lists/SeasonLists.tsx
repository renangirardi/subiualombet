import type { ReactNode } from "react";
import { FriendAvatar } from "@/components/art/FriendAvatar";
import { Icon } from "@/components/art/Icon";
import type { FriendCaptain, OverView } from "@/lib/draft/captain";
import { showDate, turnsOf, type Death } from "@/lib/draft/death";
import { TURN_LIMIT } from "@/lib/draft/turnPosition";
import { messages } from "@/lib/messages/messages";
import styles from "./lists.module.css";

/** What goes below a death's mark: its "Desfazer" and what is said of it. */
type UndoOf = (death: Death, name: string) => ReactNode;

type MarkProps = { death?: Death; name: string; undoOf?: UndoOf };

/** On its own line below the name, and the captain's mark. */
function DeathMark({ death, name, undoOf }: MarkProps) {
  if (!death) return null;
  return (
    <div className={styles.death}>
      <span className={styles.mark}>
        <Icon name="death" />
        {messages.death.mark(showDate(death.date))}
      </span>
      {undoOf?.(death, name)}
    </div>
  );
}

type ListProps = {
  friend: FriendCaptain;
  deaths: readonly Death[];
  undoOf?: UndoOf;
};

/**
 * A friend's names, with the deaths marked, and the captain where it may be
 * seen.
 */
function FriendList({ friend, deaths, undoOf }: ListProps) {
  const { player, names, chosen, captain } = friend;
  const text = messages.captain;
  const turns = turnsOf(player.position, TURN_LIMIT);
  const deathAt = (turn: number) => deaths.find((each) => each.number === turn);
  return (
    <li className={styles.card}>
      <div className={styles.friend}>
        <FriendAvatar
          listPosition={player.listPosition}
          name={player.name}
          photoUrl={player.imageUrl}
        />
        <h3 className={styles.name}>
          {player.name || messages.draft.nameless}
        </h3>
      </div>
      {captain === null && (
        <p>
          {text.label} {chosen ? text.chosen : text.notChosen}
        </p>
      )}
      <ul className={styles.names}>
        {/* A name is picked once in a draft, so it tells the captain apart. */}
        {names.map((name, index) => (
          <li key={name}>
            <span className={styles.name}>{name}</span>
            {name === captain && (
              <span className={styles.mark}>
                <Icon name="captain" />
                {text.mark}
              </span>
            )}
            <DeathMark
              death={deathAt(turns[index])}
              name={name}
              undoOf={undoOf}
            />
          </li>
        ))}
      </ul>
    </li>
  );
}

type Props = {
  view: OverView;
  /** To record a death. Without it, the lists only show. */
  control?: ReactNode;
  undoOf?: UndoOf;
};

/** The four lists in draft order, and what one may know of each captain. */
export function SeasonLists({ view, control, undoOf }: Props) {
  const { own, friends, waiting, deaths } = view;
  const text = messages.captain;
  return (
    <section className={styles.section}>
      <h2>{text.listsHeading}</h2>
      {control}
      {own && "names" in own && <p>{text.hidden}</p>}
      <ul className={styles.lists}>
        {friends.map((friend) => (
          <FriendList
            key={friend.player.position}
            friend={friend}
            deaths={deaths}
            undoOf={undoOf}
          />
        ))}
      </ul>
      {waiting && <p>{text.reload}</p>}
      {control && <p>{messages.death.reload}</p>}
    </section>
  );
}
