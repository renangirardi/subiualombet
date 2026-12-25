import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { createCallLedger } from "./callLedger";
import type { Notice, Poller, PollerEvents } from "./poller";

/** How one page follows what it shows. A constant: a new one asks anew. */
export type Live<Value> = {
  same: (one: Value, other: Value) => boolean;
  /** What stays when the page sent with a server action's answer arrives. */
  afterPage: (
    shown: Value,
    page: Value,
    metUpdate: boolean,
  ) => { value: Value; applied: boolean; askAgain: boolean };
  poll: (
    url: string,
    value: Value,
    events: PollerEvents<Value>,
  ) => Poller<Value>;
};

type State<Value> = {
  page: object;
  value: Value;
  /** A new object each time a server's page is the one applied. */
  applied: { askAgain: boolean } | null;
};

type Options<Value> = {
  /** Null never asks. */
  url: string | null;
  /** A new object with every page the server sends, even of the same value. */
  page: object;
  value: Value;
  live: Live<Value>;
  /** Called before an update or a notice changes what is on screen. */
  beforeChange: () => void;
};

type Latest<Value> = {
  value: Value;
  notice: Notice;
  beforeChange: () => void;
};

/** What the poller's news does to the page. */
const pollerEvents = <Value>(
  { same }: Live<Value>,
  latest: RefObject<Latest<Value>>,
  updated: () => void,
  setState: Dispatch<SetStateAction<State<Value>>>,
  setNotice: (notice: Notice) => void,
): PollerEvents<Value> => ({
  onUpdate: (value) => {
    updated();
    const { value: shown, beforeChange } = latest.current;
    if (!same(shown, value)) beforeChange();
    // An update with the same content changes nothing.
    setState((now) => (same(now.value, value) ? now : { ...now, value }));
  },
  onNotice: (notice) => {
    if (notice !== latest.current.notice) latest.current.beforeChange();
    latest.current.notice = notice;
    setNotice(notice);
  },
  // As a reload would: the page sends who is not signed in to `/`, or shows
  // the sign-in there.
  onSignedOut: () => window.location.replace("/"),
});

/** The shown value: from the server's pages, unless an update is newer. */
function useShown<Value>(
  { page, value, live }: Options<Value>,
  metUpdate: () => boolean,
) {
  const [state, setState] = useState<State<Value>>({
    page,
    value,
    applied: null,
  });
  if (state.page !== page) {
    const after = live.afterPage(state.value, value, metUpdate());
    const same = live.same(state.value, after.value);
    setState({
      page,
      value: same ? state.value : after.value,
      applied: after.applied ? { askAgain: after.askAgain } : state.applied,
    });
  }
  return [state, setState] as const;
}

/**
 * What follows the server by itself, the only place that knows how: by
 * polling. `duringCall` goes around each server action, so that its page and
 * the updates that crossed it are put in order.
 */
export function useLivePolled<Value>(options: Options<Value>) {
  const { url, live, beforeChange } = options;
  const [ledger] = useState(createCallLedger);
  const [state, setState] = useShown(options, ledger.metUpdate);
  const [notice, setNotice] = useState<Notice>(null);
  const poller = useRef<Poller<Value> | null>(null);
  const latest = useRef({ value: state.value, notice, beforeChange });

  useLayoutEffect(() => {
    latest.current.beforeChange = beforeChange;
  });
  // Before the value's: a page makes stale what left before it, never the
  // request that its change sends.
  useLayoutEffect(() => {
    if (state.applied) poller.current?.pageApplied(state.applied.askAgain);
  }, [state.applied]);
  useLayoutEffect(() => {
    if (latest.current.value === state.value) return;
    latest.current.value = state.value;
    poller.current?.changed(state.value);
  }, [state.value]);

  useEffect(() => {
    if (url === null) return;
    const events = pollerEvents(
      live,
      latest,
      ledger.updated,
      setState,
      setNotice,
    );
    const started = live.poll(url, latest.current.value, events);
    poller.current = started;
    const known = latest.current;
    return () => {
      started.stop();
      poller.current = null;
      known.notice = null;
      setNotice(null);
    };
  }, [url, live, ledger, setState]);

  return {
    value: state.value,
    notice,
    resume: () => poller.current?.resume(),
    duringCall: ledger.during,
  };
}
