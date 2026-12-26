import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NightView } from "@/components/auth/NightView";
import { LiveDraft } from "@/components/draft/LiveDraft";
import { parseSeasonYear } from "@/lib/draft/parseSeasonYear";
import { messages } from "@/lib/messages/messages";
import { correctAction, pickAction } from "../../../draftActions";
import { addNamesAction } from "../../../nameActions";
import { readDraftBoard } from "../../../readDraftState";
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
  const board = year === null ? null : await readDraftBoard(year, friend.email);
  if (board === "unavailable") return unavailableView();
  return (
    <NightView>
      <LiveDraft
        key={year}
        year={year}
        // A new object with each page, even of an unchanged board.
        page={{ board }}
        pickAction={pickAction}
        correctAction={correctAction}
        namesAction={addNamesAction}
      />
    </NightView>
  );
}
