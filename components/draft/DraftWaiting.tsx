import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import { START_TITLE_ID } from "./titleIds";

type Props = { names: string[]; missing: number };

/** Who is in while the start waits for the others. */
export function DraftWaiting({ names, missing }: Props) {
  const text = messages.draft;
  return (
    <section className={styles.part} aria-labelledby={START_TITLE_ID}>
      <h2 id={START_TITLE_ID} tabIndex={-1}>
        {text.heading}
      </h2>
      <p>{text.waiting}</p>
      <p>{text.joined}</p>
      <ul>
        {names.map((name, index) => (
          // Two friends may share a name, and no id reaches the screen.
          <li key={index}>{name || text.nameless}</li>
        ))}
      </ul>
      <p>{text.missing(missing)}</p>
    </section>
  );
}
