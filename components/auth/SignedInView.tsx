import type { ReactNode } from "react";
import { CemeteryScene } from "@/components/art/CemeteryScene";
import { FriendAvatar } from "@/components/art/FriendAvatar";
import { Icon } from "@/components/art/Icon";
import styles from "./authViews.module.css";

type Props = {
  greeting: string;
  name: string;
  listPosition: number;
  photoUrl?: string | null;
  buttonLabel: string;
  signOutAction: () => Promise<void>;
  /** What the game shows between the greeting and the way out. */
  children?: ReactNode;
};

export function SignedInView(props: Props) {
  return (
    <main className={styles.view}>
      <div className={styles.greeting}>
        <FriendAvatar
          listPosition={props.listPosition}
          name={props.name}
          photoUrl={props.photoUrl ?? null}
        />
        <h1>{props.greeting}</h1>
      </div>
      {props.children}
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
