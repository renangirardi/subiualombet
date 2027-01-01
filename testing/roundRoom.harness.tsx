// Draws the year page with its section of the extra round and held actions.
// Used by the tests of extra-round-opening, with `useFakeDialog`.
import { act, render, screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { CaptainRoom } from "@/components/draft/CaptainRoom";
import type {
  CancellingResult,
  OpeningResult,
  RoundSection,
} from "@/lib/draft/roundOpening";
import type { CaptainView, OverView } from "@/lib/draft/captain";
import type { DeathResult } from "@/lib/draft/death";
import { overOf, STARTED } from "@/testing/captainRoom.harness";

export const OPENED_AT = "2027-02-05T15:00:00.000Z";
export const OFFER = { number: 6, month: 1, until: "2027-02-28" };
export const OPEN = {
  number: 6,
  month: 1,
  openedAt: OPENED_AT,
  openedBy: "Ana",
  until: "2027-02-28" as string | null,
};

export const openCall = vi.fn<(data: FormData) => Promise<OpeningResult>>();
export const cancelCall =
  vi.fn<(data: FormData) => Promise<CancellingResult>>();
export const deathCall = vi.fn<(data: FormData) => Promise<DeathResult>>();
const pending = new Set<() => void>();

// React ties every later transition to one that never ends.
export function setUpRoundRoom(): void {
  afterEach(async () => {
    await act(async () => pending.forEach((end) => end()));
    pending.clear();
    openCall.mockReset();
    cancelCall.mockReset();
    deathCall.mockReset();
  });
}

type Call = typeof openCall | typeof cancelCall | typeof deathCall;

/**
 * Holds the next call of this action. The returned function answers it, with the
 * page the action sends along, if one is given.
 */
export function holdCall(call: Call) {
  let resolve!: (result: never) => void;
  const held = new Promise<never>((done) => (resolve = done));
  (call as unknown as ReturnType<typeof vi.fn>).mockReturnValueOnce(held);
  pending.add(() => resolve({ problem: null } as never));
  return async (problem: string | null, page = () => {}) => {
    await act(async () => {
      resolve({ problem } as never);
      page();
    });
  };
}

/** A player's view of a complete draft, with this in the section. */
export function viewWith(
  roundSection?: RoundSection,
  options: Parameters<typeof overOf>[0] = {},
): OverView {
  const view = { ...overOf(options), year: 2027, deaths: [], unlisted: [] };
  return roundSection ? { ...view, roundSection } : (view as OverView);
}

export function drawRounds(view: CaptainView = viewWith({ offer: OFFER })) {
  const tree = (shown: CaptainView) => (
    <CaptainRoom
      view={shown}
      action={async () => ({ problem: null })}
      deaths={{ record: deathCall, remove: deathCall, open: true }}
      unlisted={{ record: deathCall, remove: deathCall }}
      yearOver={false}
      // As the page does: the actions only with something to act on.
      {...("roundSection" in shown && {
        rounds: { open: openCall, cancel: cancelCall },
      })}
    />
  );
  const drawn = render(tree(view));
  return {
    ...drawn,
    page: (shown: CaptainView) => drawn.rerender(tree(shown)),
  };
}

export const title = () =>
  screen.queryByRole("heading", { level: 2, name: "Rodada extra" });

/** What was sent with the last call. */
export const sent = (call: Call) => Object.fromEntries(call.mock.lastCall![0]);

export { STARTED };
