import { UnavailableView } from "@/components/auth/UnavailableView";
import { messages } from "@/lib/messages/messages";
import { signOutAction } from "./authActions";

/** What a signed-in friend sees while the database cannot be reached. */
export function unavailableView() {
  return (
    <UnavailableView
      heading={messages.appName}
      message={messages.signedIn.unavailable}
      buttonLabel={messages.signedIn.signOut}
      signOutAction={signOutAction}
    />
  );
}
