import { SignedInView } from "@/components/auth/SignedInView";
import { SignedOutView } from "@/components/auth/SignedOutView";
import { TestSignInSection } from "@/components/auth/TestSignInSection";
import { UnavailableView } from "@/components/auth/UnavailableView";
import { DraftSection } from "@/components/draft/DraftSection";
import { FriendRecordUnavailableError } from "@/lib/auth/FriendRecordUnavailableError";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { readSignInNotice } from "@/lib/auth/signInNotice";
import { readTestSignInOffer } from "@/lib/auth/testFriends";
import { messages } from "@/lib/messages/messages";
import { signInAction, signOutAction, testSignInAction } from "./authActions";
import { startDraftAction, undoDraftAction } from "./draftActions";
import { readDraftState } from "./readDraftState";

type Props = {
  searchParams: Promise<{ error?: string | string[] }>;
};

/** The friend, null when not signed in, or "unavailable" without a database. */
async function readFriend() {
  try {
    return await getSignedInFriend();
  } catch (error) {
    if (error instanceof FriendRecordUnavailableError) return "unavailable";
    throw error;
  }
}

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

function unavailableView() {
  return (
    <UnavailableView
      heading={messages.appName}
      message={messages.signedIn.unavailable}
      buttonLabel={messages.signedIn.signOut}
      signOutAction={signOutAction}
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
        <DraftSection
          state={draft}
          startAction={startDraftAction}
          undoAction={undoDraftAction}
        />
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
