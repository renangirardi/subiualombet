"use client";

import {
  useCallback,
  useDeferredValue,
  useId,
  useMemo,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import {
  useRegisteredNames,
  type RegisteredNames,
} from "@/hooks/useRegisteredNames";
import { normalizePickName } from "@/lib/draft/pickName";
import { messages } from "@/lib/messages/messages";
import {
  offerFor,
  searchNames,
  searchWords,
  type IndexedName,
} from "@/lib/names/searchNames";
import pick from "./pick.module.css";
import own from "./pickList.module.css";
import list from "./pickNames.module.css";
import { PickNames } from "./PickNames";
import { PickLoadFailure } from "./PickLoadFailure";
import { PickOffer } from "./PickOffer";
import { usePickControls } from "./PickProvider";
import { useRegisterName } from "./useRegisterName";

type Props = {
  field: RefObject<HTMLInputElement | null>;
  search: string;
  onSearch: (text: string) => void;
  picks: string[];
  onChoose: (name: string) => void;
};

const NONE: IndexedName[] = [];

/** What the status line says, read out at each new count. */
function statusText(names: RegisteredNames, found: number, searching: boolean) {
  const text = messages.pick.list;
  if (names.kind === "loading") return text.loading;
  if (names.kind === "failed") return "";
  if (names.names.length === 0) return text.empty;
  return searching ? text.found(found) : text.total(found);
}

/** The names that came, filtered by the text, and what it offers. */
function useSearch(names: RegisteredNames, search: string, picks: string[]) {
  const all = names.kind === "ready" ? names.names : NONE;
  const picked = useMemo(() => new Set(picks.map(normalizePickName)), [picks]);
  const registered = useMemo(
    () => new Set(all.map((each) => each.normalized)),
    [all],
  );
  // The field draws the key before the list is filtered.
  const deferred = useDeferredValue(search);
  const words = useMemo(() => searchWords(deferred), [deferred]);
  const shown = useMemo(() => searchNames(all, words), [all, words]);
  // Of the same text as the names, since their number says where it goes.
  const offer =
    names.kind === "ready" ? offerFor(deferred, registered, picked) : null;
  return { picked, shown, offer, searching: words.length > 0 };
}

type FieldProps = {
  field: RefObject<HTMLInputElement | null>;
  search: string;
  readOnly: boolean;
  onChange: (text: string) => void;
};

function SearchField({ field, search, readOnly, onChange }: FieldProps) {
  const fieldId = useId();
  return (
    <div className={own.search}>
      <label htmlFor={fieldId}>{messages.pick.list.search}</label>
      <input
        ref={field}
        id={fieldId}
        // Not `search`: Escape would clear it before closing the dialog.
        type="text"
        className={pick.input}
        autoComplete="off"
        value={search}
        readOnly={readOnly}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

/** Registering, with names ignored while one is on its way. */
function useRegistering(options: {
  ask: () => Promise<IndexedName[] | null>;
  picked: ReadonlySet<string>;
  onChoose: (name: string) => void;
  onStay: () => void;
}) {
  const { register, registration } = usePickControls();
  const { onChoose } = options;
  const registering = useRegisterName({ register, registration, ...options });
  const { pending } = registering;
  // While a name is on its way, only "Voltar" and Escape work.
  const press = useCallback(
    (name: string) => void (pending || onChoose(name)),
    [pending, onChoose],
  );
  return { ...registering, press };
}

type FoundProps = ComponentProps<typeof PickNames> & { children: ReactNode };

/** What scrolls: the names, and what follows the last one. */
function Found({ children, ...names }: FoundProps) {
  return (
    <div className={list.scroll}>
      <PickNames {...names} />
      {children}
    </div>
  );
}

/** The search field, the status line, registering and the names. */
export function PickSearch(props: Props) {
  const { field, search, onSearch, picks, onChoose } = props;
  const { state, ask, retry } = useRegisteredNames();
  const { picked, shown, offer, searching } = useSearch(state, search, picks);
  const focusField = () => field.current?.focus();
  const registering = useRegistering({
    ask,
    picked,
    onChoose,
    onStay: focusField,
  });
  // With names found, the button to register follows them. Messages do not.
  const atEnd = offer?.kind === "register" && shown.length > 0;
  const offering = (
    <PickOffer
      offer={offer}
      atEnd={atEnd}
      pending={registering.pending}
      failed={offer?.kind === "register" && registering.failed === offer.name}
      onRegister={(name) => void registering.run(name)}
    />
  );

  return (
    <>
      <SearchField
        field={field}
        search={search}
        readOnly={registering.pending}
        onChange={(text) => {
          registering.forget();
          onSearch(text);
        }}
      />
      <div role="status" className={own.status}>
        {statusText(state, shown.length, searching)}
      </div>
      {!atEnd && offering}
      {state.kind === "failed" && (
        <PickLoadFailure
          onRetry={() => {
            focusField();
            retry();
          }}
        />
      )}
      <Found names={shown} picked={picked} onChoose={registering.press}>
        {atEnd && offering}
      </Found>
    </>
  );
}
