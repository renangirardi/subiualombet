import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NightView } from "@/components/auth/NightView";
import { DraftBoard } from "@/components/draft/DraftBoard";
import { NoDraft } from "@/components/draft/NoDraft";
import { parseSeasonYear } from "@/lib/draft/parseSeasonYear";
import { messages } from "@/lib/messages/messages";
import { readDraftOrder } from "../../../readDraftState";
import { readFriend } from "../../../readFriend";
import { unavailableView } from "../../../unavailableView";

export const metadata: Metadata = { title: messages.board.tabTitle };

type Props = { params: Promise<{ year: string }> };

export default async function DraftPage({ params }: Props) {
  const friend = await readFriend();
  if (friend === "unavailable") return unavailableView();
  // Before anything about the address, so that it tells a stranger nothing.
  if (!friend) redirect("/");

  const year = parseSeasonYear((await params).year);
  const order = year === null ? null : await readDraftOrder(year);
  if (order === "unavailable") return unavailableView();
  return (
    <NightView>
      {order ? (
        <DraftBoard year={order.year} players={order.players} />
      ) : (
        <NoDraft year={year} />
      )}
    </NightView>
  );
}
