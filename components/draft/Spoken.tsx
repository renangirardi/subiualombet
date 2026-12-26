import styles from "./live.module.css";

type Props = {
  message: string;
  count: number;
  /** Inside a dialog, which leaves `status` to the page. */
  inDialog?: boolean;
};

/** The hidden element that reads out what changed by itself. */
export function Spoken({ message, count, inDialog }: Props) {
  return (
    <p
      role={inDialog ? undefined : "status"}
      aria-live={inDialog ? "polite" : undefined}
      aria-atomic={inDialog || undefined}
      className={styles.spoken}
    >
      {/* A new element each time, so that an equal text is read again. */}
      <span key={count}>{message}</span>
    </p>
  );
}
