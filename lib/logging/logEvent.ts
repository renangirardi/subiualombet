export type LogLevel = "info" | "warn" | "error";

export type LogFields = Record<string, string | number | boolean>;

/**
 * Writes one JSON line. Pass user ids only: never an email, a name or a
 * connection string.
 */
export function logEvent(
  level: LogLevel,
  event: string,
  fields: LogFields = {},
): void {
  console[level](JSON.stringify({ ...fields, level, event }));
}
