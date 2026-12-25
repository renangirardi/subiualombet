import { FriendAvatar } from "@/components/art/FriendAvatar";
import type { OverView } from "@/lib/draft/captain";
import { messages } from "@/lib/messages/messages";
import styles from "./captain.module.css";

/** The four friends in draft order, and what one may know of each captain. */
export function FriendCaptains({ view }: { view: OverView }) {
  const { own, friends, waiting } = view;
  const text = messages.captain;
  return (
    <section className={styles.section}>
      <h2>{text.friendsHeading}</h2>
      {own && "names" in own && <p>{text.hidden}</p>}
      <ul className={styles.list}>
        {friends.map(({ player, chosen, captain }) => (
          <li key={player.position}>
            <FriendAvatar
              listPosition={player.listPosition}
              name={player.name}
              photoUrl={player.imageUrl}
            />
            <span className={styles.said}>
              <span className={styles.friend}>
                {player.name || messages.draft.nameless}
              </span>
              {captain === null ? (
                <span>{chosen ? text.chosen : text.notChosen}</span>
              ) : (
                <span className={styles.name}>{captain}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {waiting && <p>{text.reload}</p>}
    </section>
  );
}
