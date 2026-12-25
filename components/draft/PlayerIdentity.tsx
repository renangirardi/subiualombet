import { FriendAvatar } from "@/components/art/FriendAvatar";
import type { OrderPlayer } from "@/lib/draft/draftState";
import { messages } from "@/lib/messages/messages";

/** A player's picture and name, side by side in whatever holds them. */
export function PlayerIdentity({ player }: { player: OrderPlayer }) {
  return (
    <>
      <FriendAvatar
        listPosition={player.listPosition}
        name={player.name}
        photoUrl={player.imageUrl}
      />
      <span>{player.name || messages.draft.nameless}</span>
    </>
  );
}
