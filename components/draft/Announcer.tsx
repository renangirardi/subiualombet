"use client";

import type { Notice } from "@/hooks/seasonPoller";
import type { Shown } from "@/lib/draft/liveBoard";
import { useCorrectionControls } from "./CorrectionProvider";
import styles from "./live.module.css";
import { usePickControls } from "./PickProvider";
import { useAnnouncement } from "./useAnnouncement";

type Props = {
  board: Shown;
  notice: Notice;
  ownSave: (startedAt: string, number: number, name: string) => boolean;
};

/** The hidden element that reads out what changed by itself. */
export function Announcer({ board, notice, ownSave }: Props) {
  const { asking } = usePickControls();
  const { editing } = useCorrectionControls();
  const correcting =
    editing !== null &&
    editing.startedAt === board?.startedAt &&
    board.picks[editing.number - 1] !== undefined;
  const page = { board, notice };
  const said = useAnnouncement(page, asking || correcting, ownSave);
  return (
    <p role="status" className={styles.spoken}>
      {/* A new element each time, so that an equal text is read again. */}
      <span key={said.count}>{said.message}</span>
    </p>
  );
}
