"use client";

import Link from "next/link";
import { Icon } from "@/components/art/Icon";
import { showDate } from "@/lib/draft/death";
import type { RoundSection } from "@/lib/draft/roundOpening";
import { extraRoundMessages as text } from "@/lib/messages/extraRoundMessages";
import { messages } from "@/lib/messages/messages";
import styles from "./captain.module.css";
import buttons from "./draft.module.css";
import { EXTRA_ROUND_TITLE_ID } from "./titleIds";
import type { RoundNotice, RoundTarget } from "./useExtraRound";

type Draft = { year: number; startedAt: string };

type Props = Draft & {
  section: RoundSection | undefined;
  notice: RoundNotice | null;
  /** While anything of the page is on its way, neither button does anything. */
  pending: boolean;
  onAsk: (target: RoundTarget, from: HTMLButtonElement) => void;
};

/** What the last answer says of this draft, or null. */
function said({ notice, startedAt, section }: Props) {
  if (!notice || notice.startedAt !== startedAt) return null;
  // A draft undone is told of at the top of the page.
  if (notice.problem === "undone") return null;
  if (notice.action === "open") {
    const { problem, month } = notice;
    // The month is offered again: its death was undone since.
    if (problem === "had_points" && section?.offer?.month === month)
      return null;
    return problem && text.openProblems[problem](month);
  }
  const { problem, number } = notice;
  return problem ? text.cancelProblems[problem] : text.cancelled(number);
}

function RoundButton(props: {
  label: string;
  icon: "add" | "undo";
  className: string;
  pending: boolean;
  onPress: (button: HTMLButtonElement) => void;
}) {
  const { label, icon, className, pending, onPress } = props;
  return (
    <button
      type="button"
      className={className}
      // Not `disabled`: a closing confirmation returns focus here.
      aria-disabled={pending}
      onClick={(event) => onPress(event.currentTarget)}
    >
      <Icon name={icon} />
      {label}
    </button>
  );
}

function OpenRound({ open, year, startedAt, pending, onAsk }: OpenProps) {
  const { number, month, openedAt, openedBy, until } = open;
  const friend = openedBy || messages.draft.nameless;
  const target = { year, startedAt, number, month, openedAt, until };
  return (
    <>
      <p>{text.opened(friend, number, month)}</p>
      <Link
        href={`/seasons/${year}/draft`}
        prefetch={false}
        className={buttons.secondary}
      >
        <Icon name="board" />
        {text.goTo(number)}
      </Link>
      <RoundButton
        // A newer opening gets another button: focus never slides onto it.
        key={openedAt}
        label={text.cancel(number)}
        icon="undo"
        className={buttons.secondary}
        pending={pending}
        onPress={(button) => onAsk({ ...target, action: "cancel" }, button)}
      />
    </>
  );
}

type OpenProps = Draft &
  Pick<Props, "pending" | "onAsk"> & {
    open: NonNullable<RoundSection["open"]>;
  };

/** The offer of an extra round and the round that can still be cancelled. */
export function ExtraRoundSection(props: Props) {
  const { section, pending, onAsk, year, startedAt } = props;
  const message = said(props);
  const { offer, open } = section ?? {};
  if (!offer && !open && !message) return null;
  return (
    <section
      // Beside the captain's part: its column, with the board's headings and
      // focus ring.
      className={`${styles.section} ${buttons.part}`}
      aria-labelledby={EXTRA_ROUND_TITLE_ID}
    >
      {/* Focusable by script: focus lands here once a button has gone. */}
      <h2 id={EXTRA_ROUND_TITLE_ID} tabIndex={-1}>
        {text.mark}
      </h2>
      {message && (
        <p role="alert" className={buttons.message}>
          {message}
        </p>
      )}
      {open && (
        <OpenRound
          open={open}
          year={year}
          startedAt={startedAt}
          pending={pending}
          onAsk={onAsk}
        />
      )}
      {offer && (
        <>
          <p>{text.offer(offer.month, offer.number, showDate(offer.until))}</p>
          <RoundButton
            key={`${offer.month}`}
            label={text.open(offer.number)}
            icon="add"
            className={buttons.button}
            pending={pending}
            onPress={(button) => {
              const { number, month } = offer;
              const target = { year, startedAt, number, month };
              onAsk({ ...target, action: "open" }, button);
            }}
          />
        </>
      )}
    </section>
  );
}
