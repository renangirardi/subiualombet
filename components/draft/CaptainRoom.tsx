"use client";

import type { CaptainResult, CaptainView } from "@/lib/draft/captain";
import { messages } from "@/lib/messages/messages";
import { CaptainWays } from "./CaptainWays";
import { ConfirmCaptain } from "./ConfirmCaptain";
import styles from "./draft.module.css";
import { FriendCaptains } from "./FriendCaptains";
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

/** What stands in place of the captains, when there are none to show. */
function reasonOf(view: CaptainView) {
  if (view.kind === "no_year") return messages.board.noYear;
  if (view.kind === "no_draft") return messages.board.noDraft(view.year);
  return view.kind === "not_over" ? messages.captain.notOver : null;
}

/**
 * A year's captains page. It goes around every view of it, so that a message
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
      <div className={styles.part}>
        {atTop && message}
        {reason && <p>{reason}</p>}
      </div>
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
          <FriendCaptains view={view} />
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
