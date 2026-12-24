import { openYears, type DraftYears } from "./draftYears";

export type DraftPlan = {
  /** The year whose order `/` shows, or null. */
  shownYear: number | null;
  /** The years that can be started, the preselected one first. */
  startable: number[];
};

/** What `/` shows and offers, from the years that already have a draft. */
export function planDraft(
  years: DraftYears,
  startedYears: readonly number[],
): DraftPlan {
  const { suggested, other } = years;
  const open = openYears(years);
  if (startedYears.includes(suggested)) {
    return { shownYear: suggested, startable: [] };
  }
  const offered = startedYears.includes(other)
    ? [suggested]
    : [suggested, other];
  return {
    shownYear: startedYears.includes(other) ? other : null,
    startable: offered.filter((year) => open.includes(year)),
  };
}
