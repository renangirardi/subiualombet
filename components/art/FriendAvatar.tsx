import { FriendPhoto } from "./FriendPhoto";
import { FriendSubstitute } from "./FriendSubstitute";

type Props = {
  /** Place in the list of friends, from 0 to 3; null once no longer on it. */
  listPosition: number | null;
  name: string;
  photoUrl: string | null;
  /** 32 px instead of 64 px. */
  size?: "small";
};

/**
 * The only way the app shows a friend's picture: the photo, or a substitute when
 * there is none or it fails to load. Decorative, so the friend's name must be
 * visible text beside it.
 */
export function FriendAvatar({ listPosition, name, photoUrl, size }: Props) {
  const substitute = (
    <FriendSubstitute listPosition={listPosition} name={name} size={size} />
  );
  if (!photoUrl) return substitute;
  return (
    // Keyed, so that a new address is tried after one has failed.
    <FriendPhoto
      key={photoUrl}
      src={photoUrl}
      fallback={substitute}
      size={size}
    />
  );
}
