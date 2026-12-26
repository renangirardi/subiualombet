import { SignedInView } from "@/components/auth/SignedInView";
import { SignedOutView } from "@/components/auth/SignedOutView";
import { TestSignInSection } from "@/components/auth/TestSignInSection";
import { LiveHome } from "@/components/draft/LiveHome";
import { NamesLink } from "@/components/names/NamesLink";
import { readSignInNotice } from "@/lib/auth/signInNotice";
import { readTestSignInOffer } from "@/lib/auth/testFriends";
import { messages } from "@/lib/messages/messages";
import { signInAction, signOutAction, testSignInAction } from "./authActions";
import { startDraftAction, undoDraftAction } from "./draftActions";
import { readDraftState } from "./readDraftState";
import { readFriend } from "./readFriend";
import { unavailableView } from "./unavailableView";

type Props = {
  searchParams: Promise<{ error?: string | string[] }>;
};

/** The made-up friends' buttons, in local development only. */
function testSignInSection() {
  const offer = readTestSignInOffer();
  if (!offer) return null;
  const { heading, note, button, problems } = messages.testSignIn;
  return (
    <TestSignInSection
      heading={heading}
      note={note}
      problem={offer.problem ? problems[offer.problem] : null}
      choices={offer.friends.map(({ name }) => ({
        value: name,
        label: button(name),
      }))}
      signInAction={testSignInAction}
    />
  );
}

export default async function HomePage({ searchParams }: Props) {
  const friend = await readFriend();
  if (friend === "unavailable") return unavailableView();
  if (friend) {
    // Only after the access check: a signed-out visit makes no query.
    const draft = await readDraftState();
    if (draft === "unavailable") return unavailableView();
    return (
      <SignedInView
        greeting={messages.signedIn.greeting(friend.name)}
        name={friend.name}
        listPosition={friend.listPosition}
        photoUrl={friend.imageUrl}
        buttonLabel={messages.signedIn.signOut}
        signOutAction={signOutAction}
      >
        <LiveHome
          // A new object with each page, even of an unchanged draft.
          state={draft}
          startAction={startDraftAction}
          undoAction={undoDraftAction}
        />
        <NamesLink />
      </SignedInView>
    );
  }
  const notice = readSignInNotice((await searchParams).error);
  return (
    <SignedOutView
      heading={messages.appName}
      buttonLabel={messages.signIn.button}
      message={notice ? messages.signIn.notices[notice] : null}
      signInAction={signInAction}
    >
      {testSignInSection()}
    </SignedOutView>
  );
}
