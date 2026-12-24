import {
  normalizeEmail,
  readAllowedEmails,
} from "@/lib/config/readAllowedEmails";
import { logEvent } from "@/lib/logging/logEvent";

/**
 * The one rule for who may enter: a verified address that is on the list. The
 * list is read on every call, so a removed address is refused at once.
 */
export function isAllowedFriend(user: {
  email: string;
  emailVerified: boolean;
}): boolean {
  const allowed = readAllowedEmails();
  if (!allowed) {
    logEvent("error", "allowed_emails_invalid");
    return false;
  }
  return (
    user.emailVerified === true && allowed.includes(normalizeEmail(user.email))
  );
}
