// When to ask for a year's draft (docs/features/live-draft-room.md, "When the
// page asks"). Plain timers and events, with no React.
import { seasonAnswer } from "@/lib/contracts/seasonState";
import { isOver, type Shown } from "@/lib/draft/liveBoard";

const EVERY_MS = 2_000;
const LONGEST_WAIT_MS = 30_000;
const GIVE_UP_MS = 5_000;
const DISCONNECTED_MS = 6_000;
const PAUSE_MS = 30 * 60_000;

export type Notice = "disconnected" | "paused" | null;

export type PollerEvents = {
  onUpdate: (board: Shown) => void;
  onNotice: (notice: Notice) => void;
  onSignedOut: () => void;
};

type Flight = {
  abort: AbortController;
  timeout: ReturnType<typeof setTimeout>;
  /** A page arrived after it left, so its update is dropped. */
  stale: boolean;
};

type Timer = ReturnType<typeof setTimeout> | undefined;

/** Never has more than one request on its way. `stop` ends it for good. */
export class SeasonPoller {
  private flight: Flight | null = null;
  private next: Timer;
  private pauseTimer: Timer;
  private lostTimer: Timer;
  private failures = 0;
  private paused = false;
  private lost = false;
  private stopped = false;
  private hidden = document.visibilityState === "hidden";
  private over: boolean;
  /** Asks even with the draft over, until one update arrives. */
  private wantOne = false;
  /** A return to a finished draft still waits: only then may the notice come. */
  private returning = false;

  constructor(
    private readonly url: string,
    board: Shown,
    private readonly events: PollerEvents,
  ) {
    this.over = isOver(board);
    document.addEventListener("visibilitychange", this.onVisibility);
    window.addEventListener("online", this.onOnline);
    this.restartPause();
    this.restartLost();
    this.schedule(EVERY_MS);
  }

  stop() {
    this.stopped = true;
    this.abandon();
    clearTimeout(this.next);
    clearTimeout(this.pauseTimer);
    clearTimeout(this.lostTimer);
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.removeEventListener("online", this.onOnline);
  }

  resume() {
    this.paused = false;
    this.lost = false;
    this.restartPause();
    this.restartLost();
    this.report();
    this.askNow();
  }

  /** What is shown has changed, by an update or by one's own save. */
  changed(board: Shown) {
    const wasOver = this.over;
    this.over = isOver(board);
    if (this.over && !wasOver) return this.finish();
    // A new, unfinished draft of a finished year starts the asking again.
    if (this.paused || (wasOver && !this.over)) return this.resume();
    this.restartPause();
  }

  /** The page sent with a server action's answer is now the one shown. */
  pageApplied(askAgain: boolean) {
    if (this.flight) this.flight.stale = true;
    else if (askAgain) {
      this.wantOne = true;
      this.send();
    }
  }

  private finish() {
    this.returning = false;
    this.lost = false;
    this.paused = false;
    clearTimeout(this.next);
    clearTimeout(this.pauseTimer);
    clearTimeout(this.lostTimer);
    this.report();
    // Only if a page has just asked for one update, which is still owed.
    this.send();
  }

  private mayAsk() {
    const wanted = !this.over || this.wantOne;
    return !this.stopped && !this.hidden && !this.paused && wanted;
  }

  private report() {
    const lost = this.lost ? "disconnected" : null;
    this.events.onNotice(this.paused ? "paused" : lost);
  }

  private schedule(wait: number) {
    clearTimeout(this.next);
    if (this.mayAsk()) this.next = setTimeout(() => this.send(), wait);
  }

  private restartLost() {
    clearTimeout(this.lostTimer);
    if (!this.mayAsk() || (this.over && !this.returning)) return;
    this.lostTimer = setTimeout(() => {
      this.lost = true;
      this.report();
    }, DISCONNECTED_MS);
  }

  private restartPause() {
    clearTimeout(this.pauseTimer);
    if (this.over || this.stopped) return;
    this.pauseTimer = setTimeout(() => {
      this.paused = true;
      this.abandon();
      clearTimeout(this.next);
      clearTimeout(this.lostTimer);
      this.report();
    }, PAUSE_MS);
  }

  /** An abandoned request never changes anything. */
  private abandon() {
    if (!this.flight) return;
    clearTimeout(this.flight.timeout);
    this.flight.abort.abort();
    this.flight = null;
  }

  private askNow() {
    this.abandon();
    this.send();
  }

  private send() {
    clearTimeout(this.next);
    if (this.flight || !this.mayAsk()) return;
    const abort = new AbortController();
    const timeout = setTimeout(() => {
      this.abandon();
      this.fail();
    }, GIVE_UP_MS);
    const flight = { abort, timeout, stale: false };
    this.flight = flight;
    void this.receive(flight);
  }

  private async receive(flight: Flight) {
    let status = 0;
    let body: unknown = null;
    try {
      const { signal } = flight.abort;
      const response = await fetch(this.url, { cache: "no-store", signal });
      status = response.status;
      if (status === 200) body = await response.json();
    } catch {
      status = 0;
    }
    if (this.flight !== flight) return;
    clearTimeout(flight.timeout);
    this.flight = null;
    if (status === 401) {
      this.stop();
      return this.events.onSignedOut();
    }
    const parsed = status === 200 ? seasonAnswer.safeParse(body) : null;
    if (!parsed?.success) return this.fail();
    this.succeed(parsed.data.board, flight.stale);
  }

  private fail() {
    this.failures += 1;
    const wait = EVERY_MS * 2 ** (this.failures - 1);
    this.schedule(Math.min(wait, LONGEST_WAIT_MS));
  }

  private succeed(board: Shown, stale: boolean) {
    this.failures = 0;
    this.lost = false;
    this.report();
    if (stale) {
      this.wantOne = true;
      this.restartLost();
      return this.send();
    }
    this.wantOne = false;
    this.returning = false;
    const wasOver = this.over;
    this.over = isOver(board);
    this.restartLost();
    if (this.over) clearTimeout(this.pauseTimer);
    else if (wasOver) this.restartPause();
    this.events.onUpdate(board);
    this.schedule(EVERY_MS);
  }

  private readonly onVisibility = () => {
    this.hidden = document.visibilityState === "hidden";
    if (this.hidden) {
      clearTimeout(this.next);
      clearTimeout(this.lostTimer);
      return;
    }
    if (this.over) this.wantOne = this.returning = true;
    if (this.paused) this.lost = false;
    this.paused = false;
    this.restartPause();
    this.restartLost();
    this.report();
    this.askNow();
  };

  private readonly onOnline = () => {
    if (this.mayAsk()) this.askNow();
  };
}
