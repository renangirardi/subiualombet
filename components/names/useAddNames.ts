import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { AddNamesResult } from "@/lib/names/nameSaving";
import { readNameLines } from "@/lib/names/readNameLines";

export type AddNamesAction = (formData: FormData) => Promise<AddNamesResult>;

type Saved = Extract<AddNamesResult, { problem: null }>;

/** What the last press of the button came to. */
export type Outcome =
  { problem: "empty" | "too_big" | "failed" } | (Saved & { problem: null });

/** Whether the outcome asks for something to be done in the field. */
export function isAboutText(outcome: Outcome | null): boolean {
  if (outcome === null) return false;
  if (outcome.problem === null) return outcome.invalid.length > 0;
  return outcome.problem !== "failed";
}

function send(names: string, action: AddNamesAction) {
  const data = new FormData();
  data.set("names", names);
  // A call that never reaches the server is a failed sending too.
  return action(data).catch(() => ({ problem: "failed" as const }));
}

/** What a sending shares with the removals of the page: one request at a time. */
export type Turn = {
  /** A removal is on its way: nothing is sent. */
  blocked: boolean;
  onPress: () => void;
  onPending: (pending: boolean) => void;
};

/** The typed names, their sending and what came of it. */
export function useAddNames(action: AddNamesAction, turn?: Turn) {
  const [typed, setTyped] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [pending, startTransition] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (isAboutText(outcome)) field.current?.focus();
  }, [outcome]);

  function add() {
    if (pending || turn?.blocked) return;
    turn?.onPress();
    const { problem } = readNameLines(typed);
    // A new object each time, so that the focus moves at every refusal.
    if (problem !== null) return setOutcome({ problem });
    setOutcome(null);
    turn?.onPending(true);
    startTransition(async () => {
      const answer = await send(typed, action);
      // Marked again, so that it lands with the page the action sent.
      startTransition(() => {
        turn?.onPending(false);
        if (answer.problem === "signed_out") return router.replace("/");
        if (answer.problem === null) setTyped(answer.invalid.join("\n"));
        const { problem } = answer;
        setOutcome(problem === null ? answer : { problem });
      });
    });
  }

  return { typed, setTyped, outcome, pending, field, add };
}
