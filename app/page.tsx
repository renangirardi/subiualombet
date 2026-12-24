import { SignedInView } from "@/components/auth/SignedInView";
import { SignedOutView } from "@/components/auth/SignedOutView";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { readSignInNotice } from "@/lib/auth/signInNotice";
import { messages } from "@/lib/messages/messages";
import { signInAction, signOutAction } from "./authActions";

type Props = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function HomePage({ searchParams }: Props) {
  const friend = await getSignedInFriend();
  if (friend) {
    return (
      <SignedInView
        greeting={messages.signedIn.greeting(friend.name)}
        buttonLabel={messages.signedIn.signOut}
        signOutAction={signOutAction}
      />
    );
  }
  const notice = readSignInNotice((await searchParams).error);
  return (
    <SignedOutView
      heading={messages.appName}
      buttonLabel={messages.signIn.button}
      message={notice ? messages.signIn.notices[notice] : null}
      signInAction={signInAction}
    />
  );
}
