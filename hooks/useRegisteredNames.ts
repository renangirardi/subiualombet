// The asking for the registered names, once per opening of the list.
import { useCallback, useEffect, useRef, useState } from "react";
import { namesAnswer } from "@/lib/contracts/nameList";
import { indexNames, type IndexedName } from "@/lib/names/searchNames";

const GIVE_UP_MS = 10_000;

export type RegisteredNames =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; names: IndexedName[] };

type Answer = IndexedName[] | "signed_out" | null;

/** Null for every failure: no network, another status or another body. */
async function request(signal: AbortSignal): Promise<Answer> {
  try {
    const response = await fetch("/api/names", { cache: "no-store", signal });
    if (response.status === 401) return "signed_out";
    if (response.status !== 200) return null;
    const parsed = namesAnswer.safeParse(await response.json());
    return parsed.success ? indexNames(parsed.data.names) : null;
  } catch {
    return null;
  }
}

/** The answer, or null when it takes too long or is no longer wanted. */
async function answerInTime(abort: AbortController): Promise<Answer> {
  let giveUp = () => {};
  const late = new Promise<null>((resolve) => {
    giveUp = () => resolve(null);
  });
  abort.signal.addEventListener("abort", giveUp);
  const timer = setTimeout(() => abort.abort(), GIVE_UP_MS);
  try {
    return await Promise.race([request(abort.signal), late]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The names, asked as this mounts and abandoned as it goes. `ask` asks again,
 * keeping what is shown meanwhile, and returns the names, or null when they did
 * not come.
 */
export function useRegisteredNames() {
  const [state, setState] = useState<RegisteredNames>({ kind: "loading" });
  const flight = useRef<AbortController | null>(null);

  const ask = useCallback(() => {
    flight.current?.abort();
    const abort = new AbortController();
    flight.current = abort;
    return answerInTime(abort).then((answer) => {
      // A newer asking, or a closed list, takes over.
      if (flight.current !== abort) return null;
      if (answer === "signed_out") {
        window.location.replace("/");
        return null;
      }
      setState(answer ? { kind: "ready", names: answer } : { kind: "failed" });
      return answer;
    });
  }, []);

  useEffect(() => {
    void ask();
    return () => {
      const abandoned = flight.current;
      flight.current = null;
      abandoned?.abort();
    };
  }, [ask]);

  const retry = () => {
    setState({ kind: "loading" });
    void ask();
  };

  return { state, ask, retry };
}
