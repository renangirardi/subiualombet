/** Error code of a Google account that may not enter. */
export const REFUSED_CODE = "not_on_list";

/** Error code Google sends when the friend cancels. */
const CANCELLED_CODE = "access_denied";

export type SignInNotice = "refused" | "cancelled" | "failed";

/**
 * Turns the `error` parameter of `/` into one of the fixed messages. The value
 * itself is never shown.
 */
export function readSignInNotice(
  error: string | string[] | undefined,
): SignInNotice | null {
  if (error === undefined || error === "") return null;
  if (error === REFUSED_CODE) return "refused";
  if (error === CANCELLED_CODE) return "cancelled";
  return "failed";
}
