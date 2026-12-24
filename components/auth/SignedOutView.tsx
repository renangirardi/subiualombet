import type { ReactNode } from "react";
import styles from "./authViews.module.css";

type Props = {
  heading: string;
  buttonLabel: string;
  message: string | null;
  signInAction: () => Promise<void>;
  /** Shown below the sign-in button. */
  children?: ReactNode;
};

export function SignedOutView(props: Props) {
  return (
    <main className={styles.view}>
      <h1>{props.heading}</h1>
      {props.message && (
        <p role="alert" className={styles.message}>
          {props.message}
        </p>
      )}
      <form action={props.signInAction}>
        <button type="submit" className={styles.button}>
          {props.buttonLabel}
        </button>
      </form>
      {props.children}
    </main>
  );
}
