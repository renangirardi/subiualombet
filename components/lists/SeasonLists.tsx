import { FriendAvatar } from "@/components/art/FriendAvatar";
import { Icon } from "@/components/art/Icon";
import type { FriendCaptain, OverView } from "@/lib/draft/captain";
import { messages } from "@/lib/messages/messages";
import styles from "./lists.module.css";

/** A friend's five names, with the captain marked where it may be seen. */
function FriendList({ friend }: { friend: FriendCaptain }) {
  const { player, names, chosen, captain } = friend;
  const text = messages.captain;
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
        {names.map((name) => (
          <li key={name}>
            <span className={styles.name}>{name}</span>
            {name === captain && (
              <span className={styles.mark}>
                <Icon name="captain" />
                {text.mark}
              </span>
            )}
          </li>
        ))}
      </ul>
    </li>
  );
}

/** The four lists in draft order, and what one may know of each captain. */
export function SeasonLists({ view }: { view: OverView }) {
  const { own, friends, waiting } = view;
  const text = messages.captain;
  return (
    <section className={styles.section}>
      <h2>{text.listsHeading}</h2>
      {own && "names" in own && <p>{text.hidden}</p>}
      <ul className={styles.lists}>
        {friends.map((friend) => (
          <FriendList key={friend.player.position} friend={friend} />
        ))}
      </ul>
      {waiting && <p>{text.reload}</p>}
    </section>
  );
}
