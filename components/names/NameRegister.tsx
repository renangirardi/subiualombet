"use client";

import { useRef, useState } from "react";
import { BackLink } from "@/components/draft/BackLink";
import pick from "@/components/draft/pick.module.css";
import { messages } from "@/lib/messages/messages";
import { AddNames } from "./AddNames";
import { ConfirmRemoval } from "./ConfirmRemoval";
import { NameList } from "./NameList";
import styles from "./names.module.css";
import type { AddNamesAction } from "./useAddNames";
import { useRemoveName, type RemoveNameAction } from "./useRemoveName";

type Props = {
  names: string[];
  action: AddNamesAction;
  removeAction: RemoveNameAction;
};

/** The page of the registered names: adding, finding and removing them. */
export function NameRegister({ names, action, removeAction }: Props) {
  const text = messages.names;
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [adding, setAdding] = useState(false);
  const removal = useRemoveName(removeAction, { heading, field, list }, adding);
  const { confirming, pending } = removal;

  return (
    <>
      {/* Takes the focus when the last name goes. */}
      <h1 ref={heading} tabIndex={-1} className={pick.heading}>
        {text.title}
      </h1>
      <p className={styles.text}>{text.intro}</p>
      <AddNames
        action={action}
        turn={{
          blocked: pending,
          onPress: removal.forget,
          onPending: setAdding,
        }}
      />
      <BackLink />
      <NameList
        names={names}
        heading={heading}
        field={field}
        list={list}
        busy={adding || pending}
        outcome={removal.outcome}
        onSearch={removal.forget}
        onRemove={removal.ask}
      />
      {confirming !== null && (
        <ConfirmRemoval
          name={confirming}
          pending={pending}
          onConfirm={() => removal.confirm(confirming)}
          onBack={removal.back}
        />
      )}
    </>
  );
}
