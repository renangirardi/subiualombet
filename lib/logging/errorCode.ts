import type { LogFields } from "./logEvent";

const ERROR_CODE = /^[A-Z0-9_]{1,32}$/;

/**
 * The fields to log for a failure: only its short code, since an error's own
 * text can quote values and addresses.
 */
export function errorCode(error: unknown): LogFields {
  const code = (error as { code?: unknown } | null)?.code;
  const known = typeof code === "string" && ERROR_CODE.test(code);
  return known ? { code } : {};
}
