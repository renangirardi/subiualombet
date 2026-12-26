import {
  useCallback,
  useDeferredValue,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useKeptFocus } from "@/components/draft/useKeptFocus";
import { messages } from "@/lib/messages/messages";
import { indexNames, searchNames, searchWords } from "@/lib/names/searchNames";
import { FoundNames } from "./FoundNames";
import { NameSearch } from "./NameSearch";
import styles from "./names.module.css";
import type { Landings, Removal } from "./useRemoveName";

type Props = {
  names: string[];
  heading: Landings["heading"];
  field: Landings["field"];
  list: RefObject<HTMLUListElement | null>;
  busy: boolean;
  outcome: Removal | null;
  onSearch: () => void;
  onRemove: (name: string, button: HTMLButtonElement) => void;
};

/** The names the search text finds, filtered after the key is drawn. */
function useNameSearch(names: string[]) {
  const [search, setSearch] = useState("");
  const all = useMemo(() => indexNames(names), [names]);
  const deferred = useDeferredValue(search);
  const words = useMemo(() => searchWords(deferred), [deferred]);
  const shown = useMemo(() => searchNames(all, words), [all, words]);
  const searching = names.length > 0 && words.length > 0;
  return { search, setSearch, shown, searching };
}

/** The same function at every render, always calling the last one given. */
function useSteady(onRemove: Props["onRemove"]): Props["onRemove"] {
  const latest = useRef(onRemove);
  useLayoutEffect(() => {
    latest.current = onRemove;
  });
  return useCallback((name, button) => latest.current(name, button), []);
}

/** Every name, in the order given, with the search that leads to "Remover". */
export function NameList(props: Props) {
  const { names, heading, field, list, busy, outcome, onSearch } = props;
  const text = messages.names;
  const { search, setSearch, shown, searching } = useNameSearch(names);
  const remove = useSteady(props.onRemove);
  const failed = outcome?.problem ? outcome.name : null;
  // With its name out of sight, the failure is told below the search.
  const astray =
    failed !== null &&
    !(searching && shown.some(({ name }) => name === failed));
  const some = names.length > 0;
  const section = useRef<HTMLElement>(null);
  // Another friend may have removed the name whose "Remover" has the focus.
  useKeptFocus(field, { box: section, fallback: heading });

  return (
    <section
      ref={section}
      className={styles.registered}
      aria-labelledby={some ? "names-heading" : undefined}
    >
      {some && <h2 id="names-heading">{text.listHeading(names.length)}</h2>}
      {some && <p>{text.reload}</p>}
      <NameSearch
        field={field}
        search={search}
        found={searching ? shown.length : null}
        some={some}
        outcome={outcome}
        astray={astray}
        onChange={(text) => {
          onSearch();
          setSearch(text);
        }}
      />
      {some ? (
        <FoundNames
          list={list}
          names={shown}
          searching={searching}
          busy={busy}
          failed={failed}
          onRemove={remove}
        />
      ) : (
        <p className={styles.text}>{text.none}</p>
      )}
    </section>
  );
}
