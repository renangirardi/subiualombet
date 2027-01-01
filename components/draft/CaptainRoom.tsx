"use client";

import type { ReactNode } from "react";
import type { CaptainResult, CaptainView, OverView } from "@/lib/draft/captain";
import { messages } from "@/lib/messages/messages";
import { CaptainWays } from "./CaptainWays";
import { ConfirmCaptain } from "./ConfirmCaptain";
import { ConfirmExtraRound } from "./ConfirmExtraRound";
import styles from "./draft.module.css";
import { ExtraRoundSection } from "./ExtraRoundSection";
import { OverSeason } from "./OverSeason";
import { OwnCaptainSection } from "./OwnCaptainSection";
import { useCaptainChoice } from "./useCaptainChoice";
import type { DeathActions } from "./useDeaths";
import {
  useExtraRound,
  type ExtraRoundControls,
  type RoundActions,
} from "./useExtraRound";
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
  /** Sent only with an offer or a round to cancel. */
  rounds?: RoundActions;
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

/** The choice, the extra round and the deaths, which hold each other back. */
function useRoom({ view, action, deaths, unlisted, rounds }: Props) {
  const startedAt = "startedAt" in view ? view.startedAt : null;
  const choice = useCaptainChoice(action, startedAt);
  const round = useExtraRound(rounds);
  // One state for all of them: while one is on its way, no other is sent.
  const elsewhere = choice.pending || round.pending;
  const records = useRecords(deaths, unlisted, elsewhere);
  const notices = [records.deaths.notice, records.unlisted.notice];
  const replaced = isReplaced(startedAt, [...notices, round.notice]);
  return { startedAt, choice, round, records, replaced };
}

/** One's own captain and the extra round, above the rest: for a player only. */
function OwnPart(props: {
  view: OverView;
  message: ReactNode;
  pending: boolean;
  onChoose: ReturnType<typeof useCaptainChoice>["choose"];
  round: ExtraRoundControls;
}) {
  const { view, message, pending, onChoose, round } = props;
  const { year, startedAt, own, extraRounds, roundSection } = view;
  if (!own) return null;
  return (
    <>
      <OwnCaptainSection
        own={own}
        extra={extraRounds !== undefined}
        message={message}
        pending={pending}
        onChoose={(name) => {
          if (!pending) onChoose({ ...name, year, startedAt });
        }}
      />
      <ExtraRoundSection
        year={year}
        startedAt={startedAt}
        section={roundSection}
        notice={round.notice}
        pending={pending}
        onAsk={(target, from) => {
          if (!pending) round.ask(target, from);
        }}
      />
    </>
  );
}

/** The question open, about a captain or an extra round. */
function Confirmations(props: {
  choice: ReturnType<typeof useCaptainChoice>;
  round: ExtraRoundControls;
  pending: boolean;
}) {
  const { choice, round, pending } = props;
  const { confirming } = choice;
  return (
    <>
      {confirming !== null && (
        <ConfirmCaptain
          name={confirming.name}
          pending={pending}
          onConfirm={() => choice.confirm(confirming)}
          onBack={choice.back}
        />
      )}
      {round.confirming !== null && (
        <ConfirmExtraRound
          target={round.confirming}
          pending={pending}
          onConfirm={() => round.confirm(round.confirming!)}
          onBack={round.back}
        />
      )}
    </>
  );
}

/**
 * A year's lists and captains page. It goes around every view of it, so that a message
 * outlives the names it was about.
 */
export function CaptainRoom(props: Props) {
  const { view, deaths: actions, yearOver } = props;
  const { startedAt, choice, round, records, replaced } = useRoom(props);
  const { problem, choose } = choice;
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
          <OwnPart
            view={view}
            message={!atTop && message}
            pending={deaths.pending}
            onChoose={choose}
            round={round}
          />
        </OverSeason>
      )}
      <CaptainWays
        draftYear={startedAt !== null && "year" in view ? view.year : null}
      />
      <Confirmations choice={choice} round={round} pending={deaths.pending} />
    </>
  );
}
