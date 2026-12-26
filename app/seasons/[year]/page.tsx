import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NightView } from "@/components/auth/NightView";
import { CaptainRoom } from "@/components/draft/CaptainRoom";
import { parseSeasonYear } from "@/lib/draft/parseSeasonYear";
import { messages } from "@/lib/messages/messages";
import { captainAction } from "../../captainActions";
import { readCaptainView } from "../../readCaptainView";
import { readFriend } from "../../readFriend";
import { unavailableView } from "../../unavailableView";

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
  return (
    <NightView wide={view.kind === "over"}>
      <CaptainRoom key={year} view={view} action={captainAction} />
    </NightView>
  );
}
