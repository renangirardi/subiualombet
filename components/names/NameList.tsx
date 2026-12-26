import { messages } from "@/lib/messages/messages";
import styles from "./names.module.css";

/** Every name, in the order given. */
export function NameList({ names }: { names: string[] }) {
  const text = messages.names;
  if (names.length === 0) return <p className={styles.text}>{text.none}</p>;
  return (
    <section className={styles.registered} aria-labelledby="names-heading">
      <h2 id="names-heading">{text.listHeading(names.length)}</h2>
      <p>{text.reload}</p>
      <ul className={styles.list}>
        {names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </section>
  );
}
