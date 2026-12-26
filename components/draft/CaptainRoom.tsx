"use client";

import type { ReactNode } from "react";
import type { CaptainResult, CaptainView } from "@/lib/draft/captain";
import { messages } from "@/lib/messages/messages";
import { SeasonLists } from "../lists/SeasonLists";
import { CaptainWays } from "./CaptainWays";
import { ConfirmCaptain } from "./ConfirmCaptain";
import styles from "./draft.module.css";
import { OwnCaptainSection } from "./OwnCaptainSection";
import { useCaptainChoice } from "./useCaptainChoice";

type Props = {
  view: CaptainView;
  action: (formData: FormData) => Promise<CaptainResult>;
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
function Notices(props: { message: ReactNode; reason: string | null }) {
  const { message, reason } = props;
  if (!message && !reason) return null;
  return (
    <div className={styles.part}>
      {message}
      {reason && <p>{reason}</p>}
    </div>
  );
}

/**
 * A year's lists and captains page. It goes around every view of it, so that a message
 * outlives the names it was about.
 */
export function CaptainRoom({ view, action }: Props) {
  const startedAt = "startedAt" in view ? view.startedAt : null;
  const { confirming, pending, problem, choose, confirm, back } =
    useCaptainChoice(action, startedAt);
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
      <Notices message={atTop && message} reason={reason} />
      {view.kind === "over" && (
        <div className={styles.draft}>
          {view.own && (
            <OwnCaptainSection
              own={view.own}
              message={!atTop && message}
              pending={pending}
              onChoose={(name) =>
                choose({ ...name, year: view.year, startedAt: view.startedAt })
              }
            />
          )}
          <SeasonLists view={view} />
        </div>
      )}
      <CaptainWays
        draftYear={startedAt !== null && "year" in view ? view.year : null}
      />
      {confirming !== null && (
        <ConfirmCaptain
          name={confirming.name}
          pending={pending}
          onConfirm={() => confirm(confirming)}
          onBack={back}
        />
      )}
    </>
  );
}
