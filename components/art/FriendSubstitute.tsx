import { friendInitials } from "@/lib/friends/friendInitials";
import styles from "./FriendAvatar.module.css";
import { GhostFace } from "./GhostFace";

// By list position, so that the four friends never share a color.
const FILLS = [styles.primary, styles.success, styles.textMuted, styles.moon];

type Props = { listPosition: number; name: string };

/**
 * What stands where a photo would: the friend's initials, or a ghost for a name
 * that gives none. Drawn here, so it asks nothing of anyone.
 */
export function FriendSubstitute({ listPosition, name }: Props) {
  const initials = friendInitials(name);
  const fill = initials ? FILLS[listPosition] : styles.nameless;
  return (
    <span className={`${styles.substitute} ${fill}`} aria-hidden="true">
      {initials || <GhostFace />}
    </span>
  );
}
