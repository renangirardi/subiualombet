"use client";

import type { ReactNode } from "react";
import type { CaptainResult, CaptainView, OverView } from "@/lib/draft/captain";
import { messages } from "@/lib/messages/messages";
import { Scoreboard } from "../lists/Scoreboard";
import { SeasonLists } from "../lists/SeasonLists";
import { CaptainWays } from "./CaptainWays";
import { ConfirmCaptain } from "./ConfirmCaptain";
import { DeathLists } from "./DeathLists";
import styles from "./draft.module.css";
import { OwnCaptainSection } from "./OwnCaptainSection";
import { ScoreboardImageButton } from "./ScoreboardImageButton";
import { useCaptainChoice } from "./useCaptainChoice";
import { useDeaths, type DeathActions, type DeathControls } from "./useDeaths";

type Props = {
  view: CaptainView;
  action: (formData: FormData) => Promise<CaptainResult>;
  /** Without them, the lists only show. */
  deaths?: DeathActions;
  /** Whether the lists' year has ended. Without it, there is no scoreboard. */
  yearOver?: boolean;
  /** The day of the game. Without it, there is no image of the scoreboard. */
  today?: string;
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
      {replaced && (
        <p role="alert" className={styles.message}>
          {messages.death.problems.undone}
        </p>
      )}
      {reason && <p>{reason}</p>}
    </div>
  );
}

/** Once the draft is over: one's own part, the scoreboard and the four lists. */
function Over(props: {
  view: OverView;
  actions?: DeathActions;
  deaths: DeathControls;
  yearOver?: boolean;
  today?: string;
  children: ReactNode;
}) {
  const { view, actions, deaths, yearOver, today, children } = props;
  return (
    <div className={styles.draft}>
      {children}
      {yearOver !== undefined && <Scoreboard view={view} yearOver={yearOver} />}
      {yearOver !== undefined && today !== undefined && (
        <ScoreboardImageButton view={view} yearOver={yearOver} today={today} />
      )}
      {actions ? (
        <DeathLists view={view} actions={actions} deaths={deaths} />
      ) : (
        <SeasonLists view={view} />
      )}
    </div>
  );
}

/**
 * A year's lists and captains page. It goes around every view of it, so that a message
 * outlives the names it was about.
 */
export function CaptainRoom(props: Props) {
  const { view, action, deaths: actions, ...dated } = props;
  const startedAt = "startedAt" in view ? view.startedAt : null;
  const { confirming, pending, problem, choose, confirm, back } =
    useCaptainChoice(action, startedAt);
  // One state for the choice, the record and the undo.
  const deaths = useDeaths(actions, pending);
  // An undone draft is told of only once the year has a newer one.
  const replaced =
    deaths.notice?.problem === "undone" &&
    startedAt !== null &&
    startedAt !== deaths.notice.startedAt;
  const message = problem && (
    <p role="alert" className={styles.message}>
      {messages.captain.problems[problem]}
    </p>
  );
  const atTop = problem === "undone" || view.kind !== "over" || !view.own;
  const reason = reasonOf(view);

  return (
    <>
      <h1>{headingOf(view)}</h1>
      <Notices message={atTop && message} replaced={replaced} reason={reason} />
      {view.kind === "over" && (
        <Over view={view} actions={actions} deaths={deaths} {...dated}>
          {view.own && (
            <OwnCaptainSection
              own={view.own}
              message={!atTop && message}
              pending={deaths.pending}
              onChoose={(name) => {
                if (deaths.pending) return;
                choose({ ...name, year: view.year, startedAt: view.startedAt });
              }}
            />
          )}
        </Over>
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
