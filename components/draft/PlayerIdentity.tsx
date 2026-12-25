import type { ReactNode } from "react";
import { FriendAvatar } from "@/components/art/FriendAvatar";
import type { OrderPlayer } from "@/lib/draft/draftState";
import { messages } from "@/lib/messages/messages";
import styles from "./pick.module.css";

type Props = {
  player: OrderPlayer;
  /** The name this player picked in the turn shown. */
  pick?: string;
  /** What goes below the picked name. */
  children?: ReactNode;
};

/**
 * A player's picture and name, side by side in whatever holds them, and the
 * picked name below the player's.
 */
export function PlayerIdentity({ player, pick, children }: Props) {
  const name = player.name || messages.draft.nameless;
  return (
    <>
      <FriendAvatar
        listPosition={player.listPosition}
        name={player.name}
        photoUrl={player.imageUrl}
      />
      {pick === undefined ? (
        <span>{name}</span>
      ) : (
        <span className={styles.said}>
          <span className={styles.friend}>{name}</span>
          <span className={styles.name}>{pick}</span>
          {children}
        </span>
      )}
    </>
  );
}
