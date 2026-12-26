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

/** Registering the searched name, or why it cannot be. */
export function PickOffer(props: Props) {
  const { offer, pending, failed, atEnd = false, onRegister } = props;
  const hintId = useId();
  const { box, button } = useKeptInView(atEnd && failed);
  if (!offer) return null;
  if (offer.kind !== "register") {
    return (
      <p role="alert" className={styles.message}>
        {messages.pick.problems[offer.kind]}
      </p>
    );
  }
  const text = messages.pick.list;
  return (
    <div ref={box} className={`${own.offer} ${atEnd ? own.end : ""}`}>
      {failed && (
        <p role="alert" className={styles.message}>
          {text.registerFailed}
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
        onClick={() => onRegister(offer.name)}
      >
        <Icon name="add" />
        <span>{text.register(offer.name)}</span>
      </button>
      <p id={hintId} className={own.hint}>
        {text.registerHint}
      </p>
    </div>
  );
}
