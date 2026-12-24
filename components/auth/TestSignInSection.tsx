import styles from "./authViews.module.css";

type Props = {
  heading: string;
  note: string;
  /** Shown when there is nobody to offer. */
  problem: string | null;
  choices: { value: string; label: string }[];
  signInAction: (formData: FormData) => Promise<void>;
};

/** The local development entrance: one button per made-up friend. */
export function TestSignInSection(props: Props) {
  return (
    <section className={styles.testSection} aria-labelledby="test-sign-in">
      <h2 id="test-sign-in">{props.heading}</h2>
      <p>{props.note}</p>
      {props.problem && <p className={styles.message}>{props.problem}</p>}
      {props.choices.length > 0 && (
        <form action={props.signInAction} className={styles.choices}>
          {props.choices.map((choice) => (
            <button
              key={choice.value}
              type="submit"
              name="friend"
              value={choice.value}
              className={styles.button}
            >
              {choice.label}
            </button>
          ))}
        </form>
      )}
    </section>
  );
}
