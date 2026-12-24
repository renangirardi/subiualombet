import styles from "./authViews.module.css";

type Props = {
  greeting: string;
  buttonLabel: string;
  signOutAction: () => Promise<void>;
};

export function SignedInView(props: Props) {
  return (
    <main className={styles.view}>
      <h1>{props.greeting}</h1>
      <form action={props.signOutAction}>
        <button type="submit" className={styles.button}>
          {props.buttonLabel}
        </button>
      </form>
    </main>
  );
}
