import { messages } from "@/lib/messages/messages";
import { BackLink } from "./BackLink";
import styles from "./draft.module.css";

/** In place of the board: a year without a draft, or null for no valid year. */
export function NoDraft({ year }: { year: number | null }) {
  const { heading, noDraft, noYearHeading, noYear } = messages.board;
  return (
    <>
      <h1>{year === null ? noYearHeading : heading(year)}</h1>
      <div className={styles.part}>
        <p>{year === null ? noYear : noDraft(year)}</p>
        <BackLink />
      </div>
    </>
  );
}
