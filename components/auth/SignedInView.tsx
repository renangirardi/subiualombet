import { CemeteryScene } from "@/components/art/CemeteryScene";
import { Icon } from "@/components/art/Icon";
import { FriendPhoto } from "./FriendPhoto";
import styles from "./authViews.module.css";

type Props = {
  greeting: string;
  photoUrl?: string | null;
  buttonLabel: string;
  signOutAction: () => Promise<void>;
};

export function SignedInView(props: Props) {
  return (
    <main className={styles.view}>
      <div className={styles.greeting}>
        {props.photoUrl ? (
          <FriendPhoto key={props.photoUrl} src={props.photoUrl} />
        ) : null}
        <h1>{props.greeting}</h1>
      </div>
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
