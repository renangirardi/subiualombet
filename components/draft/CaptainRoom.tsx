"use client";

import type { ReactNode } from "react";
import type { CaptainResult, CaptainView } from "@/lib/draft/captain";
import { messages } from "@/lib/messages/messages";
import { CaptainWays } from "./CaptainWays";
import { ConfirmCaptain } from "./ConfirmCaptain";
import styles from "./draft.module.css";
import { OverSeason } from "./OverSeason";
import { OwnCaptainSection } from "./OwnCaptainSection";
import { useCaptainChoice } from "./useCaptainChoice";
import type { DeathActions } from "./useDeaths";
import { useRecords, type UnlistedActions } from "./useUnlistedDeaths";

type Props = {
  view: CaptainView;
  action: (formData: FormData) => Promise<CaptainResult>;
  /** Without them, the lists only show. */
  deaths?: DeathActions;
  /** For the deaths of people in no list. */
  unlisted?: UnlistedActions;
  /** Whether the lists' year has ended. Without it, there is no scoreboard. */
  yearOver?: boolean;
};

function headingOf(view: CaptainView) {
  const text = messages.captain;
  return view.kind === "no_year" ? text.noYearHeading : text.heading(view.year);
}

/** What stands in place of the lists, when there are none to show. */
function reasonOf(view: CaptainView) {
  if (view.kind === "no_year") return messages.board.noYear;
  if (view.kind === "no_draft") return messages.board.noDraft(view.year);
  return view.kind === "not_over" ? messages.captain.notOver : null;
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className={styles.message}>
      {children}
    </p>
  );
}

/** Left out when empty: an empty part would still take its gap. */
function Notices(props: {
  message: ReactNode;
  /** The draft a death was about is gone, and this is a newer one. */
  replaced: boolean;
  reason: string | null;
}) {
  const { message, replaced, reason } = props;
  if (!message && !replaced && !reason) return null;
  return (
    <div className={styles.part}>
      {message}
      {replaced && <Alert>{messages.death.problems.undone}</Alert>}
      {reason && <p>{reason}</p>}
    </div>
  );
}

/** An undone draft is told of only once the year has a newer one. */
function isReplaced(
  startedAt: string | null,
  notices: readonly ({ problem: string | null; startedAt: string } | null)[],
) {
  return notices.some(
    (notice) =>
      notice?.problem === "undone" &&
      startedAt !== null &&
      startedAt !== notice.startedAt,
  );
}

/** The captain's choice and the deaths, which hold each other back. */
function useRoom({ view, action, deaths, unlisted }: Props) {
  const startedAt = "startedAt" in view ? view.startedAt : null;
  const choice = useCaptainChoice(action, startedAt);
  // One state for the choice, the records and the undos.
  const records = useRecords(deaths, unlisted, choice.pending);
  const notices = [records.deaths.notice, records.unlisted.notice];
  const replaced = isReplaced(startedAt, notices);
  return { startedAt, choice, records, replaced };
}

/**
 * A year's lists and captains page. It goes around every view of it, so that a message
 * outlives the names it was about.
 */
export function CaptainRoom(props: Props) {
  const { view, deaths: actions, yearOver } = props;
  const { startedAt, choice, records, replaced } = useRoom(props);
  const { confirming, problem, choose, confirm, back } = choice;
  const { deaths } = records;
  const message = problem && (
    <Alert>{messages.captain.problems[problem]}</Alert>
  );
  const atTop = problem === "undone" || view.kind !== "over" || !view.own;
  const reason = reasonOf(view);

  return (
    <>
      <h1>{headingOf(view)}</h1>
      <Notices message={atTop && message} replaced={replaced} reason={reason} />
      {view.kind === "over" && (
        <OverSeason
          view={view}
          actions={actions}
          records={records}
          unlistedActions={props.unlisted}
          yearOver={yearOver}
        >
          {view.own && (
            <OwnCaptainSection
              own={view.own}
              extra={view.extraRounds !== undefined}
              message={!atTop && message}
              pending={deaths.pending}
              onChoose={(name) => {
                if (deaths.pending) return;
                choose({ ...name, year: view.year, startedAt: view.startedAt });
              }}
            />
          )}
        </OverSeason>
      )}
      <CaptainWays
        draftYear={startedAt !== null && "year" in view ? view.year : null}
      />
      {confirming !== null && (
        <ConfirmCaptain
          name={confirming.name}
          pending={deaths.pending}
          onConfirm={() => confirm(confirming)}
          onBack={back}
        />
      )}
    </>
  );
}
