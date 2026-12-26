import styles from "./FriendAvatar.module.css";
import { GHOST } from "./ghostShape";

/**
 * The smiling ghost of the browser tab (app/icon.svg), without its square. It
 * uses no ids, so copies cannot clash. The view box leaves room for the hem
 * inside a circle.
 */
export function GhostFace() {
  return (
    <svg viewBox={GHOST.viewBox} focusable="false">
      <path className={styles.ghost} d={GHOST.body} />
      {GHOST.eyes.map((eye) => (
        <ellipse key={eye.cx} className={styles.face} {...eye} />
      ))}
      <path className={styles.face} d={GHOST.mouth} />
    </svg>
  );
}
