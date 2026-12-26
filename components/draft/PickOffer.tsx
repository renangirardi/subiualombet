"use client";

import { useEffect, useId, useRef } from "react";
import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import type { Offer } from "@/lib/names/searchNames";
import styles from "./draft.module.css";
import own from "./pickList.module.css";

type Props = {
  offer: Offer;
  pending: boolean;
  failed: boolean;
  /** After the last name found, scrolling with the names. */
  atEnd?: boolean;
  onRegister: (name: string) => void;
  /** For a correction: takes the text as typed, another spelling. */
  onUse?: (name: string) => void;
};

/** A message put above the button must not push it out of what scrolls. */
function useKeptInView(moved: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!moved) return;
    // The button last: with little room, it is what has to show.
    box.current?.scrollIntoView?.({ block: "nearest" });
    button.current?.scrollIntoView?.({ block: "nearest" });
  }, [moved]);
  return { box, button };
}

/** Registering the searched name, using its spelling, or why neither. */
export function PickOffer(props: Props) {
  const { offer, pending, failed, atEnd = false, onRegister, onUse } = props;
  const hintId = useId();
  const { box, button } = useKeptInView(atEnd && failed);
  if (!offer) return null;
  if (!("name" in offer)) {
    return (
      <p role="alert" className={styles.message}>
        {messages.pick.problems[offer.kind]}
      </p>
    );
  }
  const { correction, pick } = messages;
  const spelling = offer.kind === "spelling";
  const label = spelling ? correction.useSpelling : pick.list.register;
  return (
    <div ref={box} className={`${own.offer} ${atEnd ? own.end : ""}`}>
      {failed && (
        <p role="alert" className={styles.message}>
          {pick.list.registerFailed}
        </p>
      )}
      <button
        ref={button}
        type="button"
        // Names found come first: the button is then the quieter one.
        className={`${atEnd ? styles.secondary : styles.button} ${own.register}`}
        // Not `disabled`: the button keeps the focus while it waits.
        aria-disabled={pending}
        aria-describedby={hintId}
        onClick={() => (spelling ? onUse : onRegister)?.(offer.name)}
      >
        {spelling ? <Icon name="correct" /> : <Icon name="add" />}
        <span>{label(offer.name)}</span>
      </button>
      <p id={hintId} className={own.hint}>
        {spelling
          ? correction.spellingHint(offer.listed)
          : pick.list.registerHint}
      </p>
    </div>
  );
}
