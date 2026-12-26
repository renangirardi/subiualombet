import styles from "./death.module.css";
import buttons from "./draft.module.css";

type Props = {
  /** What was done, or nothing. */
  done: string;
  problem: string | null;
};

/** What is said below a button that records a death. */
export function RecordSaid({ done, problem }: Props) {
  return (
    <>
      <p role="status" className={styles.status}>
        {done}
      </p>
      {problem && (
        <p role="alert" className={buttons.message}>
          {problem}
        </p>
      )}
    </>
  );
}
