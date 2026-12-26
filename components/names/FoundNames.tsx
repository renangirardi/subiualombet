import { memo, type RefObject } from "react";
import { Icon } from "@/components/art/Icon";
import draft from "@/components/draft/draft.module.css";
import { removalMessages } from "@/lib/messages/removalMessages";
import type { IndexedName } from "@/lib/names/searchNames";
import styles from "./names.module.css";

type Props = {
  list: RefObject<HTMLUListElement | null>;
  names: IndexedName[];
  /** Each name found has its "Remover"; without a search, none does. */
  searching: boolean;
  /** A request is on its way: "Remover" does nothing. */
  busy: boolean;
  /** The name whose removal failed, which says so below it. */
  failed: string | null;
  onRemove: (name: string, button: HTMLButtonElement) => void;
};

/**
 * The names, as found by the search. Memoized: a key is drawn before the list
 * is filtered again.
 */
export const FoundNames = memo(function FoundNames(props: Props) {
  const { list, names, searching, busy, failed, onRemove } = props;
  const text = removalMessages;
  return (
    <ul ref={list} className={styles.list}>
      {names.map(({ name }) =>
        searching ? (
          <li key={name} className={styles.found}>
            <span>{name}</span>
            <button
              type="button"
              className={draft.secondary}
              aria-label={text.removeName(name)}
              // Not `disabled`: a closing confirmation returns focus here.
              aria-disabled={busy}
              data-remove={name}
              onClick={(event) => onRemove(name, event.currentTarget)}
            >
              <Icon name="remove" />
              {text.remove}
            </button>
            {failed === name && (
              <p role="alert" className={styles.message}>
                {text.failed}
              </p>
            )}
          </li>
        ) : (
          <li key={name}>{name}</li>
        ),
      )}
    </ul>
  );
});
