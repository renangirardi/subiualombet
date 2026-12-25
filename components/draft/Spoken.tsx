import styles from "./live.module.css";

type Props = { message: string; count: number };

/** The hidden element that reads out what changed by itself. */
export function Spoken({ message, count }: Props) {
  return (
    <p role="status" className={styles.spoken}>
      {/* A new element each time, so that an equal text is read again. */}
      <span key={count}>{message}</span>
    </p>
  );
}
