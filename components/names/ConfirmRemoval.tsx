import { Icon } from "@/components/art/Icon";
import {
  ConfirmDialog,
  type ConfirmState,
} from "@/components/draft/ConfirmDialog";
import { removalMessages } from "@/lib/messages/removalMessages";
import styles from "./names.module.css";

type Props = ConfirmState & { name: string };

/** The question before a name leaves the list. */
export function ConfirmRemoval({ name, ...state }: Props) {
  const text = removalMessages;
  return (
    <ConfirmDialog
      {...state}
      question={text.question}
      confirmLabel={text.confirm}
      icon={<Icon name="remove" />}
    >
      <p className={styles.asked}>{name}</p>
      <p>{text.loss}</p>
    </ConfirmDialog>
  );
}
