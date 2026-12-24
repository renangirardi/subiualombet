import { CemeteryScene } from "@/components/art/CemeteryScene";
import { Icon } from "@/components/art/Icon";
import styles from "./authViews.module.css";

type Props = {
  heading: string;
  message: string;
  buttonLabel: string;
  signOutAction: () => Promise<void>;
};

/** For a signed-in friend while the database cannot be reached. */
export function UnavailableView(props: Props) {
  return (
    <main className={styles.view}>
      <h1>{props.heading}</h1>
      <p role="alert" className={styles.message}>
        {props.message}
      </p>
      <form action={props.signOutAction}>
        <button type="submit" className={styles.button}>
          <Icon name="signOut" />
          {props.buttonLabel}
        </button>
      </form>
      <CemeteryScene />
    </main>
  );
}
