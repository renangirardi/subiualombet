import {
  normalizeEmail,
  readAllowedEmails,
} from "@/lib/config/readAllowedEmails";

/**
 * A friend's place in ALLOWED_EMAILS, from 0 to 3: it sets their color. It is
 * not the draft order. Only the position may leave the server, never the email.
 * Throws for an address that is not on the list, which has no position.
 */
export function findListPosition(email: string): number {
  const position = readAllowedEmails()?.indexOf(normalizeEmail(email)) ?? -1;
  if (position < 0) throw new Error("Address without a list position");
  return position;
}
