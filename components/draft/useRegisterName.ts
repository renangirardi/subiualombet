import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { normalizePickName } from "@/lib/draft/pickName";
import type { IndexedName } from "@/lib/names/searchNames";
import type { RegisterName } from "./PickProvider";

type Options = {
  register: RegisterName;
  /** Kept outside the list: it holds a list opened while a call is away. */
  registration: {
    sending: boolean;
    start: () => (() => void) | null;
  };
  /** Asks for the names again; null when they did not come. */
  ask: () => Promise<IndexedName[] | null>;
  /** The normalized names picked in the draft. */
  picked: ReadonlySet<string>;
  /** The name a correction starts from, which cannot be chosen. */
  saved?: string;
  onChoose: (name: string) => void;
  /** Called when the names were asked again and none could be chosen. */
  onStay: () => void;
};

function send(name: string, register: RegisterName) {
  const data = new FormData();
  data.set("names", name);
  // A call that never reaches the server is a failed one.
  return register(data).catch(() => ({ problem: "failed" as const }));
}

/** Whether the list is still there, for an answer that arrives later. */
function useStillOpen() {
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  return open;
}

/** Registering the searched name from the list, then choosing it. */
export function useRegisterName(options: Options) {
  // The name that was not registered: its message goes with no other's button.
  const [failed, setFailed] = useState<string | null>(null);
  // A call that stopped holding, and then another: only the last one counts.
  const last = useRef<() => void>(null);
  const open = useStillOpen();
  // Read when the answer arrives, which may be renders later.
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });

  /** Someone registered it meanwhile: chosen with the spelling there is. */
  async function chooseRegistered(name: string, end: () => void) {
    const names = await latest.current.ask();
    // Closed, or a newer one was sent while the names were on their way.
    if (!open.current || last.current !== end) return;
    const normalized = normalizePickName(name);
    const found = names?.find((each) => each.normalized === normalized);
    const { picked, saved, onChoose, onStay } = latest.current;
    const free = found && found.name !== saved && !picked.has(normalized);
    if (free) onChoose(found.name);
    else onStay();
  }

  async function follow(
    name: string,
    answer: Awaited<ReturnType<typeof send>>,
    end: () => void,
  ) {
    if (answer.problem === null && answer.added === 1) {
      latest.current.onChoose(name);
    } else if (answer.problem === null && answer.repeated.length > 0) {
      await chooseRegistered(name, end);
    } else {
      setFailed(name);
    }
  }

  async function run(name: string) {
    const end = latest.current.registration.start();
    if (!end) return;
    last.current = end;
    setFailed(null);
    const answer = await send(name, latest.current.register);
    if (answer.problem === "signed_out") return window.location.replace("/");
    // A closed list opens nothing. The name stays registered.
    if (open.current && last.current === end) await follow(name, answer, end);
    end();
  }

  const forget = () => setFailed(null);
  const pending = options.registration.sending;
  return { pending, failed, run, forget };
}
