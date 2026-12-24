import styles from "./FriendAvatar.module.css";

/**
 * The smiling ghost of the browser tab (app/icon.svg), without its square. It
 * uses no ids, so copies cannot clash. The view box leaves room for the hem
 * inside a circle.
 */
export function GhostFace() {
  return (
    <svg viewBox="-2 -2 36 36" focusable="false">
      <path
        className={styles.ghost}
        d="M5 29V15C5 8 9.5 3 16 3S27 8 27 15V29L23.3 26L19.7 29L16 26L12.3 29L8.7 26Z"
      />
      <ellipse className={styles.face} cx="11.5" cy="13.5" rx="2.5" ry="3.2" />
      <ellipse className={styles.face} cx="20.5" cy="13.5" rx="2.5" ry="3.2" />
      <path
        className={styles.face}
        d="M11 19H21C20.5 22.5 18.5 24 16 24S11.5 22.5 11 19Z"
      />
    </svg>
  );
}
