"use client";

import { useRef } from "react";
import type { Notice } from "@/hooks/seasonPoller";
import type { Shown } from "@/lib/draft/liveBoard";
import { Announcement } from "./Announcement";
import { useCorrectionControls } from "./CorrectionProvider";
import { usePickControls } from "./PickProvider";
import { Spoken } from "./Spoken";
import { useAnnouncement } from "./useAnnouncement";
import { useNewPicks } from "./useNewPicks";

type Props = {
  board: Shown;
  notice: Notice;
  ownSave: (startedAt: string, number: number, name: string) => boolean;
};

/**
 * What the page tells of what changed by itself: the announcement of others'
 * picks, and the hidden element that reads out the rest.
 */
export function Announcer({ board, notice, ownSave }: Props) {
  const { asking } = usePickControls();
  const { editing } = useCorrectionControls();
  const correcting =
    editing !== null &&
    editing.startedAt === board?.startedAt &&
    board.picks[editing.number - 1] !== undefined;
  const held = asking || correcting;
  const { picks, open, close } = useNewPicks(board, held);
  const page = { board, notice };
  const said = useAnnouncement(page, held, ownSave, picks.length > 0);
  const status = useRef<HTMLParagraphElement>(null);
  return (
    <>
      <Spoken {...said} ref={status} />
      {open && board && (
        <Announcement
          board={board}
          picks={picks}
          onClose={close}
          outlives={status}
        />
      )}
    </>
  );
}
