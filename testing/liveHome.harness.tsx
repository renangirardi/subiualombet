// The draft section of `/` over the held route of `liveDraft.harness`, with
// server actions whose answers are held too. Used by the tests of live-home,
// with `setUpLiveHome`.
import { act, render } from "@testing-library/react";
import { startTransition } from "react";
import { afterEach, beforeEach, vi } from "vitest";
import { LiveHome } from "@/components/draft/LiveHome";
import type {
  DraftState,
  StartResult,
  UndoResult,
} from "@/lib/draft/draftState";
import {
  ORDER,
  STARTED,
  onTheWay,
  setUpFakeRoute,
  tick,
} from "@/testing/liveDraft.harness";

export const FRIENDS = ["Ana", "Bia", "Caio", "Duda"];

type OrderOptions = {
  year?: number;
  startedAt?: string;
  hasPicks?: boolean;
  names?: string[];
};

export function orderOf(options: OrderOptions = {}) {
  const { year = 2027, startedAt = STARTED, hasPicks = false } = options;
  const players = (options.names ?? ORDER).map((name, index) => ({
    position: index + 1,
    name,
    imageUrl: null,
    listPosition: index,
  }));
  return { year, startedAt, players, hasPicks };
}

export const ready = (...years: number[]) => ({
  kind: "ready" as const,
  years,
});

export const waiting = (missing: number, names = FRIENDS) => ({
  kind: "waiting" as const,
  names: names.slice(0, 4 - missing),
  missing,
});

/** A state of `/`: its order, or none, and its start, or none. */
export const home = (
  order: DraftState["order"] = null,
  start: DraftState["start"] = null,
): DraftState => ({ order, start });

export const MISSING = home(null, waiting(1));
export const READY = home(null, ready(2027, 2028));
/** 2027 drawn in June, with no pick, so `/` offers no other start. */
export const DRAWN = home(orderOf());
export const PICKED = home(orderOf({ hasPicks: true }));

export const startAction = vi.fn<(data: FormData) => Promise<StartResult>>();
export const undoAction = vi.fn<(data: FormData) => Promise<UndoResult>>();

const open = new Set<() => void>();

export function setUpLiveHome(): void {
  setUpFakeRoute();
  beforeEach(() => {
    startAction.mockReset().mockResolvedValue({ failed: false });
    undoAction.mockReset().mockResolvedValue({ problem: null });
  });
  // Registered last, so it runs while the clock is still the fake one.
  afterEach(async () => {
    await act(async () => open.forEach((end) => end()));
    open.clear();
  });
}

export function drawHome(first: DraftState, { strict = false } = {}) {
  const tree = (state: DraftState) => (
    <main>
      <h1>Olá, Ana!</h1>
      <LiveHome
        // A new object with each page, as from the server.
        state={{ ...state }}
        startAction={startAction}
        undoAction={undoAction}
      />
    </main>
  );
  const view = render(tree(first), { reactStrictMode: strict });
  /** The page the server sends, as with an action's answer. */
  const page = (state: DraftState) => view.rerender(tree(state));
  return { ...view, page };
}

/** Answers the request on its way with this state. */
export async function answerHome(state: DraftState): Promise<void> {
  const [held] = onTheWay();
  if (!held) throw new Error("no request is on its way");
  await act(async () => held.respond(200, { draft: state }));
}

/** Lets the next request leave, then gives it this state. */
export async function homeUpdate(state: DraftState): Promise<void> {
  if (onTheWay().length === 0) await tick(2000);
  await answerHome(state);
}

/**
 * Holds the next call of an action. `answer` ends it, with the page it sends
 * along if one is given; `lose` ends it as a call that got no answer.
 */
function holdCall<Result>(action: (data: FormData) => Promise<Result>) {
  let resolve!: (result: Result) => void;
  let reject!: (error: Error) => void;
  const call = new Promise<Result>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  vi.mocked(action).mockReturnValueOnce(call);
  // Nothing is left pending for the next test.
  open.add(() => reject(new TypeError("Failed to fetch")));
  return {
    answer: async (result: Result, send?: () => void) => {
      await act(async () => {
        resolve(result);
        if (send) startTransition(send);
      });
    },
    lose: async () => {
      await act(async () => reject(new TypeError("Failed to fetch")));
    },
  };
}

export const holdStart = () => holdCall<StartResult>(startAction);
export const holdUndo = () => holdCall<UndoResult>(undoAction);

export const TEXTS = {
  drawn: "A ordem de 2027 foi sorteada.",
  redrawn: "Um novo sorteio de 2027 foi feito.",
  moved: "Esta página agora mostra a ordem de 2026.",
  gone: "A ordem de 2027 não está mais nesta página.",
  picked:
    "O draft já tem escolhas, então o sorteio não pode mais ser desfeito.",
  ready: "Os quatro amigos já entraram. Qualquer um pode fazer o sorteio.",
  oneMissing: "Falta 1 amigo.",
  startFailed: "Não foi possível fazer o sorteio. Tente novamente.",
  undoFailed: "Não foi possível desfazer o sorteio. Tente novamente.",
  replaced:
    "O sorteio que você viu já foi desfeito. Esta ordem é de um novo sorteio.",
};

export const START_2027 = "Sortear a ordem de 2027";
export const UNDO_2027 = "Desfazer o sorteio de 2027";
