"use client";

import type { ReactNode } from "react";
import type { OverView } from "@/lib/draft/captain";
import { Scoreboard } from "../lists/Scoreboard";
import { SeasonLists } from "../lists/SeasonLists";
import { DeathLists } from "./DeathLists";
import styles from "./draft.module.css";
import { UnlistedDeaths } from "./UnlistedDeaths";
import type { DeathActions } from "./useDeaths";
import type { UnlistedActions, useRecords } from "./useUnlistedDeaths";

type Props = {
  view: OverView;
  actions?: DeathActions;
  records: ReturnType<typeof useRecords>;
  unlistedActions?: UnlistedActions;
  yearOver?: boolean;
  /** One's own part, above the rest. */
  children: ReactNode;
};

/**
 * Once the draft is over: one's own part, the scoreboard, the four lists and the
 * deaths outside them.
 */
export function OverSeason(props: Props) {
  const { view, actions, records, yearOver, children } = props;
  const { deaths, unlisted } = records;
  // Only with its records, and once the year has a valid date.
  const outside = view.unlisted && props.unlistedActions && actions?.open;
  return (
    <div className={styles.draft}>
      {children}
      {yearOver !== undefined && <Scoreboard view={view} yearOver={yearOver} />}
      {actions ? (
        <DeathLists view={view} actions={actions} deaths={deaths} />
      ) : (
        <SeasonLists view={view} />
      )}
      {outside && (
        <UnlistedDeaths
          view={view}
          unlisted={unlisted}
          pending={deaths.pending}
        />
      )}
    </div>
  );
}
