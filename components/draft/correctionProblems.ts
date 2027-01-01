import { extraRoundMessages } from "@/lib/messages/extraRoundMessages";
import { messages } from "@/lib/messages/messages";

/** What each refusal of a correction says. */
export const CORRECTION_PROBLEMS = {
  ...messages.correction.problems,
  ...extraRoundMessages.correctionProblems,
};
