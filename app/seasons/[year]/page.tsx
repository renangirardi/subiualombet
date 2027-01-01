import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NightView } from "@/components/auth/NightView";
import { CaptainRoom } from "@/components/draft/CaptainRoom";
import { datesOpen, todayOfGame } from "@/lib/draft/death";
import { parseSeasonYear } from "@/lib/draft/parseSeasonYear";
import { messages } from "@/lib/messages/messages";
import { captainAction } from "../../captainActions";
import { recordDeathAction, removeDeathAction } from "../../deathActions";
import { readCaptainView } from "../../readCaptainView";
import { cancelRoundAction, openRoundAction } from "../../extraRoundActions";
import { readFriend } from "../../readFriend";
import { unavailableView } from "../../unavailableView";
import {
  recordUnlistedDeathAction,
  removeUnlistedDeathAction,
} from "../../unlistedDeathActions";

export const metadata: Metadata = { title: messages.captain.tabTitle };

type Props = { params: Promise<{ year: string }> };

export default async function SeasonPage({ params }: Props) {
  const friend = await readFriend();
  if (friend === "unavailable") return unavailableView();
  // Before anything about the address, so that it tells a stranger nothing.
  if (!friend) redirect("/");

  const year = parseSeasonYear((await params).year);
  const view =
    year === null
      ? ({ kind: "no_year" } as const)
      : await readCaptainView(year, friend.email);
  if (view === "unavailable") return unavailableView();
  const today = todayOfGame(new Date());
  const deaths = {
    record: recordDeathAction,
    remove: removeDeathAction,
    open: year !== null && datesOpen(year, today),
  };
  const unlisted = {
    record: recordUnlistedDeathAction,
    remove: removeUnlistedDeathAction,
  };
  // A year is over once the dates of the next one are open.
  const yearOver = year !== null && datesOpen(year + 1, today);
  // Only with something to act on, so that the page is otherwise as it was.
  const rounds =
    view.kind === "over" && view.roundSection
      ? { rounds: { open: openRoundAction, cancel: cancelRoundAction } }
      : {};
  return (
    <NightView wide={view.kind === "over"}>
      <CaptainRoom
        key={year}
        view={view}
        action={captainAction}
        deaths={deaths}
        unlisted={unlisted}
        yearOver={yearOver}
        {...rounds}
      />
    </NightView>
  );
}
