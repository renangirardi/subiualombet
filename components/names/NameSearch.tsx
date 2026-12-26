import pick from "@/components/draft/pick.module.css";
import { messages } from "@/lib/messages/messages";
import { removalMessages } from "@/lib/messages/removalMessages";
import styles from "./names.module.css";
import type { Landings, Removal } from "./useRemoveName";

const FIELD_ID = "names-search";
const HINT_ID = "names-search-hint";

type Props = {
  field: Landings["field"];
  search: string;
  /** How many names the search finds, or null without a search. */
  found: number | null;
  /** With no name registered there is no search. */
  some: boolean;
  outcome: Removal | null;
  /** The failed removal's name is not among those shown. */
  astray: boolean;
  onChange: (text: string) => void;
};

/** The search, its count and what a removal came to. */
export function NameSearch(props: Props) {
  const { field, search, found, some, outcome, astray, onChange } = props;
  return (
    <div className={styles.search}>
      {some && (
        <>
          <label htmlFor={FIELD_ID}>{messages.pick.list.search}</label>
          <p id={HINT_ID}>{removalMessages.searchHint}</p>
          <input
            ref={field}
            id={FIELD_ID}
            type="search"
            className={`${pick.input} ${styles.dark}`}
            autoComplete="off"
            aria-describedby={HINT_ID}
            value={search}
            onChange={(event) => onChange(event.target.value)}
          />
        </>
      )}
      {/* Always on the page, or its first text may not be read out. */}
      <div role="status">
        {found !== null && <p>{messages.pick.list.found(found)}</p>}
        {outcome && !outcome.problem && (
          <p className={styles.message}>
            {removalMessages.removed(outcome.name)}
          </p>
        )}
      </div>
      {astray && (
        <p role="alert" className={styles.message}>
          {removalMessages.failed}
        </p>
      )}
    </div>
  );
}
