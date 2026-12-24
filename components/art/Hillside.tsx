import styles from "./CemeteryScene.module.css";

/** The ghost's way up, with grass and pebbles on the slope. */
export function Hillside() {
  return (
    <>
      <path
        className={styles.trail}
        d="M150 219C158 190 258 200 282 172C297 154 281 142 270 132"
      />
      <path
        className={styles.grass}
        d="M34 137l-5-10M39 137v-13M44 137l5-9M112 176l-4-8M116 176l1-10M120 176l5-7M304 184l-5-9M308 184v-12M312 184l5-8M58 209l-3-7M62 209l3-8M205 141l-4-8M209 141l2-9"
      />
      <path
        className={styles.earth}
        d="M70 140c2-6 14-6 16 0zM232 208c2-7 17-7 19 0zM254 208c1-4 9-4 10 0zM12 184c1-5 11-5 12 0z"
      />
    </>
  );
}
