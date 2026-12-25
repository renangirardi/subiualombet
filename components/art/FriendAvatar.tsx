import { FriendPhoto } from "./FriendPhoto";
import { FriendSubstitute } from "./FriendSubstitute";

type Props = {
  /** Place in the list of friends, from 0 to 3; null once no longer on it. */
  listPosition: number | null;
  name: string;
  photoUrl: string | null;
};

/**
 * The only way the app shows a friend's picture: the photo, or a substitute when
 * there is none or it fails to load. Decorative, so the friend's name must be
 * visible text beside it.
 */
export function FriendAvatar({ listPosition, name, photoUrl }: Props) {
  const substitute = (
    <FriendSubstitute listPosition={listPosition} name={name} />
  );
  if (!photoUrl) return substitute;
  // Keyed, so that a new address is tried after one has failed.
  return <FriendPhoto key={photoUrl} src={photoUrl} fallback={substitute} />;
}
