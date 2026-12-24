import styles from "./CemeteryScene.module.css";
import { Ghost } from "./Ghost";
import { Hillside } from "./Hillside";
import { Tombstones } from "./Tombstones";

/**
 * A small ghost climbing the hill toward three tombstones. Decorative, so hidden
 * from assistive technology, with no text.
 *
 * The bottom of the drawing belongs 16 px above the foot of the hill of the
 * views of `/`: the tombstones and the ghost are placed on that curve.
 */
export function CemeteryScene() {
  return (
    <svg
      className={styles.scene}
      viewBox="0 0 328 224"
      aria-hidden="true"
      focusable="false"
    >
      <Hillside />
      <Tombstones />
      <Ghost />
    </svg>
  );
}
