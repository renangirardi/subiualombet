"use client";

import { useId } from "react";
import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import type { Offer } from "@/lib/names/searchNames";
import styles from "./draft.module.css";
import own from "./pickList.module.css";

type Props = {
  offer: Offer;
  pending: boolean;
  failed: boolean;
  onRegister: (name: string) => void;
};

/** Above the names: registering the searched one, or why it cannot be. */
export function PickOffer({ offer, pending, failed, onRegister }: Props) {
  const hintId = useId();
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
    <div className={own.offer}>
      {failed && (
        <p role="alert" className={styles.message}>
          {text.registerFailed}
        </p>
      )}
      <button
        type="button"
        className={`${styles.button} ${own.register}`}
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
