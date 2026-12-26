"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/art/Icon";
import type { OwnCaptain, OwnName } from "@/lib/draft/captain";
import { messages } from "@/lib/messages/messages";
import styles from "./captain.module.css";
import buttons from "./draft.module.css";
import { CAPTAIN_LINE_ID, captainButtonId } from "./titleIds";

type Props = {
  own: OwnCaptain;
  /** What went wrong, shown right above the names or the captain. */
  message: ReactNode;
  /** While a choice, a record or an undo is on its way, none can be chosen. */
  pending: boolean;
  onChoose: (name: OwnName) => void;
};

/** One's own captain, or the five names to choose it from. */
export function OwnCaptainSection(props: Props) {
  const { own, message, pending, onChoose } = props;
  const text = messages.captain;
  return (
    <section className={styles.section}>
      <h2>{text.ownHeading}</h2>
      {"names" in own && (
        <div>
          <p>{text.intro}</p>
          <p>{text.final}</p>
        </div>
      )}
      {message}
      {"captain" in own ? (
        // Focusable by script: focus lands here once it is chosen.
        <p id={CAPTAIN_LINE_ID} tabIndex={-1} className={styles.own}>
          <Icon name="captain" />
          <span className={styles.name}>{own.captain}</span>
        </p>
      ) : (
        <ul className={styles.list}>
          {own.names.map((each) => (
            <li key={each.number}>
              <span className={styles.name}>{each.name}</span>
              <button
                id={captainButtonId(each.number)}
                type="button"
                className={buttons.button}
                aria-label={text.chooseName(each.name)}
                // Not `disabled`: a closing confirmation returns focus here.
                aria-disabled={pending}
                onClick={() => onChoose(each)}
              >
                <Icon name="captain" />
                {text.choose}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
