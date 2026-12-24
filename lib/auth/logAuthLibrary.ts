import { logEvent, type LogLevel } from "@/lib/logging/logEvent";

const EMAIL = /[^\s"'<>]+@[^\s"'<>]+/g;

/**
 * Better Auth's log lines, without their arguments: those can carry an email,
 * a name or a token.
 */
export function logAuthLibrary(
  level: LogLevel | "debug",
  message: string,
): void {
  logEvent(level === "debug" ? "info" : level, "auth_library", {
    message: message.replace(EMAIL, "[email]"),
  });
}
