import styles from "./CemeteryScene.module.css";

type Props = {
  /** Where the foot of the stone stands, and how far it leans. */
  place: string;
  outline: string;
  highlight: string;
  crack: string;
};

/** A blank slab with a darker side for depth, a lit edge and a crack. */
function Stone({ place, outline, highlight, crack }: Props) {
  return (
    <g transform={place}>
      <path className={styles.earth} d={outline} transform="translate(6 -1)" />
      <path className={styles.stone} d={outline} />
      <path className={styles.shine} d={highlight} />
      <path className={styles.crack} d={crack} />
    </g>
  );
}

/** Three blank tombstones, each leaning its own way, along the crest. */
export function Tombstones() {
  return (
    <>
      <Stone
        place="translate(40 90) rotate(-11)"
        outline="M-19 4V-28C-19 -53 19 -53 19 -28V4Z"
        highlight="M-13 -12V-28C-13 -37 -8 -42 -1 -43"
        crack="M19 -24L10 -21L13 -14L6 -10"
      />
      <Stone
        place="translate(101 89) rotate(4)"
        outline="M-23 4V-49Q-17 -49 -17 -55C-15 -79 15 -79 17 -55Q17 -49 23 -49V4Z"
        highlight="M-17 -12V-42M-11 -56C-10 -64 -6 -69 1 -70"
        crack="M6 -71L2 -60L8 -53L3 -43"
      />
      {/* A gothic point, about to topple. */}
      <Stone
        place="translate(163 94) rotate(13)"
        outline="M-17 4V-33C-17 -47 -8 -54 0 -60C8 -54 17 -47 17 -33V4Z"
        highlight="M-11 -11V-33C-11 -40 -8 -45 -4 -48"
        crack="M17 -22L8 -24L6 -17L0 -16"
      />

      {/* The earth and grass that hold them. */}
      <path
        className={styles.earth}
        d="M13 96C22 80 62 78 73 92C56 98 30 99 13 96ZM70 95C80 78 126 79 136 92C118 98 90 99 70 95ZM138 94C146 82 184 84 193 101C176 103 154 101 138 94Z"
      />
      <path
        className={styles.grass}
        d="M18 93l-3-8M21 93l1-10M25 94l5-7M76 92l-4-7M79 92v-10M128 91l-1-9M131 92l5-8M142 93l-4-7M182 99v-10M185 100l5-7"
      />
    </>
  );
}
