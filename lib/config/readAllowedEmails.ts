import { z } from "zod";

const listSchema = z
  .array(z.email())
  .length(4)
  .refine((emails) => new Set(emails).size === emails.length);

/** Addresses are compared without regard to case or surrounding spaces. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * The four friends' addresses, normalized, or null unless ALLOWED_EMAILS holds
 * exactly four valid, different ones. Null means nobody is allowed in.
 */
export function readAllowedEmails(
  source: Record<string, string | undefined> = process.env,
): readonly string[] | null {
  const entries = (source.ALLOWED_EMAILS ?? "").split(",").map(normalizeEmail);
  const result = listSchema.safeParse(entries);
  return result.success ? result.data : null;
}
