import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NightView } from "@/components/auth/NightView";
import { NameRegister } from "@/components/names/NameRegister";
import { messages } from "@/lib/messages/messages";
import { addNamesAction, removeNameAction } from "../nameActions";
import { readFriend } from "../readFriend";
import { readNames } from "../readNames";
import { unavailableView } from "../unavailableView";

export const metadata: Metadata = { title: messages.names.tabTitle };

export default async function NamesPage() {
  const friend = await readFriend();
  if (friend === "unavailable") return unavailableView();
  // Only after the access check: a stranger makes no query.
  if (!friend) redirect("/");

  const names = await readNames();
  if (names === "unavailable") return unavailableView();
  return (
    <NightView>
      <NameRegister
        names={names}
        action={addNamesAction}
        removeAction={removeNameAction}
      />
    </NightView>
  );
}
