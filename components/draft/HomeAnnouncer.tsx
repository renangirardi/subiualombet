"use client";

import type { Notice } from "@/hooks/poller";
import type { DraftState } from "@/lib/draft/draftState";
import { Spoken } from "./Spoken";
import { useHomeAnnouncement } from "./useAnnouncement";

type Props = {
  state: DraftState;
  notice: Notice;
  /** A confirmation is open. */
  held: boolean;
  answers: number;
};

/** The hidden element that reads out what changed by itself on `/`. */
export function HomeAnnouncer({ state, notice, held, answers }: Props) {
  const said = useHomeAnnouncement({ state, notice }, held, answers);
  return <Spoken {...said} />;
}
