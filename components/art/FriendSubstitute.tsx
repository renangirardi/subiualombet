import { friendInitials } from "@/lib/friends/friendInitials";
import styles from "./FriendAvatar.module.css";
import { GhostFace } from "./GhostFace";

// By list position, so that the four friends never share a color.
const FILLS = [styles.primary, styles.success, styles.textMuted, styles.moon];

type Props = {
  listPosition: number | null;
  name: string;
  size?: "small";
};

/**
 * What stands where a photo would: the friend's initials, or a ghost for a name
 * that gives none. Drawn here, so it asks nothing of anyone.
 */
export function FriendSubstitute({ listPosition, name, size }: Props) {
  const initials = friendInitials(name);
  // Someone off the list takes no friend's color.
  const own = listPosition === null ? styles.neutral : FILLS[listPosition];
  const fill = initials ? own : styles.nameless;
  const small = size ? ` ${styles[size]}` : "";
  return (
    <span className={`${styles.substitute} ${fill}${small}`} aria-hidden="true">
      {initials || <GhostFace />}
    </span>
  );
}
