import { BackLink } from "@/components/draft/BackLink";
import { messages } from "@/lib/messages/messages";
import { AddNames } from "./AddNames";
import { NameList } from "./NameList";
import styles from "./names.module.css";
import type { AddNamesAction } from "./useAddNames";

type Props = { names: string[]; action: AddNamesAction };

/** The page of the registered names: adding some, and all there are. */
export function NameRegister({ names, action }: Props) {
  const text = messages.names;
  return (
    <>
      <h1>{text.title}</h1>
      <p className={styles.text}>{text.intro}</p>
      <AddNames action={action} />
      <BackLink />
      <NameList names={names} />
    </>
  );
}
