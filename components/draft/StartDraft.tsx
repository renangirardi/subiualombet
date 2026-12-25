"use client";

import { useState, type Ref } from "react";
import { Icon } from "@/components/art/Icon";
import type { StartResult } from "@/lib/draft/draftState";
import { messages } from "@/lib/messages/messages";
import { ConfirmDraft } from "./ConfirmDraft";
import styles from "./draft.module.css";
import { START_TITLE_ID } from "./titleIds";
import { useDraftStart } from "./useDraftStart";
import { useReportDialog } from "./useReportDialog";
import { YearChoice } from "./YearChoice";

type Props = {
  /** The years that can be started, the preselected one first; maybe none. */
  years: number[];
  action: (formData: FormData) => Promise<StartResult>;
  /** Names the draft shown beside it: a failure's message goes when it does. */
  draftShown?: string;
};

/**
 * The year the friend picked, or else the preselected one. A pick that is no
 * longer offered is forgotten, so an undone draft brings the suggestion back.
 */
function useChosenYear(years: number[]) {
  const [chosen, setChosen] = useState<number | null>(null);
  if (chosen !== null && !years.includes(chosen)) setChosen(null);
  const year = chosen !== null && years.includes(chosen) ? chosen : years[0];
  return [year, setChosen] as const;
}

type SectionProps = {
  years: number[];
  year: number;
  failed: boolean;
  pending: boolean;
  startButton: Ref<HTMLButtonElement>;
  onChoose: (year: number) => void;
  onStart: () => void;
};

function StartSection(props: SectionProps) {
  const { years, year, failed, pending, startButton } = props;
  const text = messages.draft;
  return (
    <section className={styles.part} aria-labelledby={START_TITLE_ID}>
      <h2 id={START_TITLE_ID} tabIndex={-1}>
        {text.heading}
      </h2>
      <p>{text.ready}</p>
      {years.length > 1 && (
        <YearChoice
          years={years}
          year={year}
          disabled={pending}
          onChange={props.onChoose}
        />
      )}
      {failed && (
        <p role="alert" className={styles.message}>
          {text.failed}
        </p>
      )}
      <button
        ref={startButton}
        type="button"
        className={styles.button}
        // Not `disabled`: a closing confirmation returns focus here.
        aria-disabled={pending}
        onClick={props.onStart}
      >
        <Icon name="draw" />
        {text.start(year)}
      </button>
    </section>
  );
}

/** The start of a draft: the year, the button and the confirmation. */
export function StartDraft({ years, action, draftShown }: Props) {
  const [year, setChosen] = useChosenYear(years);
  const offered = [...years].sort().join();
  const { confirming, failed, pending, startButton, ask, confirm, back } =
    useDraftStart(action, years.length > 0, `${draftShown} ${offered}`);
  useReportDialog(confirming !== null);

  return (
    <>
      {years.length > 0 && (
        <StartSection
          years={years}
          year={year}
          failed={failed && confirming === null}
          pending={pending}
          startButton={startButton}
          onChoose={setChosen}
          onStart={() => ask(year)}
        />
      )}
      {/* Apart from the section: an update never closes it. */}
      {confirming !== null && (
        <ConfirmDraft
          year={confirming}
          pending={pending}
          onConfirm={() => confirm(confirming)}
          onBack={back}
        />
      )}
    </>
  );
}
