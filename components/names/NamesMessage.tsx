import { messages } from "@/lib/messages/messages";
import own from "./names.module.css";
import type { Outcome } from "./useAddNames";

/** The field points here when the message is about its text. */
export const MESSAGE_ID = "names-message";

/** Up to three sentences: added, then repeated and invalid when there are any. */
function resultText({
  added,
  repeated,
  invalid,
}: Extract<Outcome, { problem: null }>) {
  const text = messages.names;
  return [
    text.added(added),
    repeated.length > 0 && text.repeated(repeated),
    invalid.length > 0 && text.invalid(invalid.length),
  ]
    .filter(Boolean)
    .join(" ");
}

/** The result of a sending, or what stopped it. */
export function NamesMessage({ outcome }: { outcome: Outcome | null }) {
  return (
    <div id={MESSAGE_ID}>
      {/* On the page from the start, or its first text may not be read out. */}
      <div role="status">
        {outcome?.problem === null && (
          <p className={own.message}>{resultText(outcome)}</p>
        )}
      </div>
      {outcome && outcome.problem !== null && (
        <p role="alert" className={own.message}>
          {messages.names.problems[outcome.problem]}
        </p>
      )}
    </div>
  );
}
