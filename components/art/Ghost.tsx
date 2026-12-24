import styles from "./CemeteryScene.module.css";

/**
 * The smiling ghost, leaning uphill to the left with a hand reaching for the
 * top. Its hem steps down to the right, along the slope.
 */
export function Ghost() {
  return (
    <>
      <ellipse
        className={styles.earth}
        cx="266"
        cy="121"
        rx="40"
        ry="7"
        transform="rotate(16 266 121)"
      />
      {/* The hand reaching ahead, behind the body so the two join. */}
      <path
        className={styles.ghost}
        d="M232 78C221 77 214 69 211 60C208 51 196 53 198 63C201 79 214 93 234 94Z"
      />
      <path
        className={styles.ghost}
        d="M228 104C228 82 213 25 249 21C281 18 291 50 291 80C291 97 293 110 304 116C310 120 308 127 301 126C296 126 293 124 290 122C287 130 278 130 273 119C270 127 258 126 254 114C250 122 240 119 238 109C236 113 228 112 228 104Z"
      />
      {/* The other hand, swinging behind. */}
      <path
        className={styles.ghost}
        d="M286 76C297 74 306 79 308 87C309 94 300 96 296 90C294 87 291 87 287 89Z"
      />
      <path className={styles.fold} d="M282 74C284 90 283 100 289 110" />

      <g transform="rotate(-7 248 62)">
        <ellipse className={styles.face} cx="232" cy="54" rx="5" ry="7.5" />
        <ellipse className={styles.face} cx="254" cy="54" rx="5.5" ry="8" />
        <circle className={styles.glint} cx="230.5" cy="51" r="2" />
        <circle className={styles.glint} cx="252.5" cy="51" r="2.2" />
        <ellipse className={styles.blush} cx="228" cy="67" rx="4.5" ry="2.8" />
        <ellipse className={styles.blush} cx="265" cy="68" rx="5.5" ry="3" />
        <path
          className={styles.face}
          d="M235 66C240 69 249 69 255 65C254 74 250 79 244 79C239 79 236 73 235 66Z"
        />
      </g>
    </>
  );
}
