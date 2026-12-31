// A route whose answers are held, a controlled clock and tab, and the draft's
// page around them. Used by the tests of live-draft-room, with `setUpFakeRoute`.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { LiveDraft } from "@/components/draft/LiveDraft";
import { TURN_LINE_ID } from "@/components/draft/titleIds";
import type {
  BoardView,
  CorrectionResult,
  PickResult,
} from "@/lib/draft/draftState";
import type { Shown } from "@/lib/draft/liveBoard";
import { nextTurn } from "@/lib/draft/turnPosition";
import type { AddNamesResult } from "@/lib/names/nameSaving";
import {
  chooseFromList,
  forgetNames,
  namesResponse,
  register,
  searchField,
} from "@/testing/pickList.harness";

export { openList, search, searchField } from "@/testing/pickList.harness";

export const STARTED = "2027-01-05T12:00:00.000Z";
export const AGAIN = "2027-01-05T12:05:00.000Z";
/** The stored order of 2027 in the Brief's examples. */
export const ORDER = ["Caio", "Ana", "Duda", "Bia"];
/** Twenty names, one for each turn. */
export const TWENTY = Array.from({ length: 20 }, (_, i) => `Nome ${i + 1}`);

type BoardOptions = {
  picks?: string[];
  startedAt?: string;
  /** The place of the friend looking; Caio's is 1 and Ana's 2. */
  own?: number | null;
  year?: number;
  names?: string[];
  /** Left out, as for a year without extra rounds. */
  extraRounds?: number;
  extraClosed?: boolean;
};

export function boardOf(options: BoardOptions = {}): BoardView {
  const { picks = [], startedAt = STARTED, own = 1 } = options;
  const { year = 2027, names = ORDER } = options;
  const players = names.map((name, index) => ({
    position: index + 1,
    name,
    imageUrl: null,
    listPosition: index,
  }));
  const { extraRounds, extraClosed } = options;
  const extra = extraRounds ? { extraRounds, extraClosed } : {};
  const onTurn = nextTurn(picks.length, extra)?.position === own;
  return {
    year,
    startedAt,
    players,
    picks,
    onTurn,
    ownPosition: own,
    ...extra,
  };
}

export type Held = {
  url: string;
  init: RequestInit;
  signal: AbortSignal;
  /** Milliseconds since the test began. */
  at: number;
  answered: boolean;
  respond: (status: number, body?: unknown) => void;
  answer: (board: Shown) => void;
  lose: () => void;
};

/** Every request made in this test, in order. */
export const requests: Held[] = [];
let began = 0;
let visibility: DocumentVisibilityState = "visible";

export const now = () => Date.now() - began;
export const last = () => requests[requests.length - 1];
/** Neither answered nor abandoned. */
export const onTheWay = () =>
  requests.filter((each) => !each.answered && !each.signal.aborted);

function fakeFetch(url: string, init: RequestInit): Promise<unknown> {
  // The list's names are answered at once, apart from the board's requests.
  if (url === "/api/names") return namesResponse();
  return new Promise((resolve, reject) => {
    const held: Held = {
      url,
      init,
      signal: init.signal!,
      at: now(),
      answered: false,
      // Even once abandoned, to show that a late answer changes nothing.
      respond: (status, body) => {
        held.answered = true;
        resolve({ status, json: async () => body });
      },
      answer: (board) => held.respond(200, { board }),
      lose: () => {
        held.answered = true;
        reject(new TypeError("Failed to fetch"));
      },
    };
    requests.push(held);
  });
}

export function setVisibility(state: DocumentVisibilityState): void {
  visibility = state;
}

/** The tab hidden or visible again, as a browser tells it. */
export async function turnTab(state: DocumentVisibilityState): Promise<void> {
  visibility = state;
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

export async function networkBack(): Promise<void> {
  await act(async () => {
    window.dispatchEvent(new Event("online"));
  });
}

export const tick = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

export function setUpFakeRoute(): void {
  beforeEach(() => {
    vi.useFakeTimers();
    began = Date.now();
    requests.length = 0;
    forgetNames();
    visibility = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
    vi.stubGlobal("fetch", vi.fn(fakeFetch));
    pickAction.mockReset().mockResolvedValue({ problem: null });
    correctAction.mockReset().mockResolvedValue({ problem: null });
    namesAction.mockReset().mockResolvedValue({ problem: "failed" });
  });
  // React ties every later transition to one that never ends.
  afterEach(async () => {
    await act(async () => open.forEach((end) => end()));
    open.clear();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, "visibilityState");
  });
}

export const pickAction = vi.fn<(data: FormData) => Promise<PickResult>>();
export const correctAction =
  vi.fn<(data: FormData) => Promise<CorrectionResult>>();
export const namesAction = vi.fn<(data: FormData) => Promise<AddNamesResult>>();

const open = new Set<() => void>();

type Problem = PickResult["problem"] | CorrectionResult["problem"];

/**
 * Holds the next call of an action. The returned function answers it, with the
 * page the action sends along, if one is given.
 */
export function holdAction(action: typeof pickAction | typeof correctAction) {
  let resolve!: (result: never) => void;
  const call = new Promise<never>((done) => (resolve = done));
  (action as unknown as ReturnType<typeof vi.fn>).mockReturnValueOnce(call);
  open.add(() => resolve({ problem: null } as never));
  return async (problem: Problem, page = () => {}) => {
    await act(async () => {
      resolve({ problem } as never);
      page();
    });
  };
}

type Options = { year?: number | null; strict?: boolean };

export function drawLive(board: Shown, options: Options = {}) {
  const { year = 2027, strict = false } = options;
  const tree = (shown: Shown) => (
    <LiveDraft
      year={year}
      page={{ board: shown }}
      pickAction={pickAction}
      correctAction={correctAction}
      namesAction={namesAction}
    />
  );
  const view = render(tree(board), { reactStrictMode: strict });
  /** The page the server sends, as with an action's answer. */
  const page = (shown: Shown) => view.rerender(tree(shown));
  return { ...view, page };
}

/** Lets the next request leave, then gives it this answer. */
export async function update(board: Shown): Promise<void> {
  if (onTheWay().length === 0) await tick(2000);
  await answerNow(board);
}

/** Answers the request on its way. */
export async function answerNow(board: Shown): Promise<void> {
  const [held] = onTheWay();
  if (!held) throw new Error("no request is on its way");
  await act(async () => held.answer(board));
}

export const button = (name: string) => screen.getByRole("button", { name });
export const queryButton = (name: string) =>
  screen.queryByRole("button", { name });
export const dialog = () => screen.queryByRole<HTMLDialogElement>("dialog");
export const alert = () => screen.queryByRole("alert")?.textContent ?? null;
export const turnLine = () => document.getElementById(TURN_LINE_ID);
export const heading = () => screen.getByRole("heading", { level: 1 });
export const focused = () => document.activeElement;
/** The button that opens the list of names. */
export const pickButton = () =>
  screen.queryByRole<HTMLButtonElement>("button", { name: "Escolher um nome" });
/** The search of the correction's list. */
export const correctionField = searchField;

/** The element with this text on screen, leaving the announcer aside. */
export const onScreen = (text: string | RegExp) =>
  screen.queryByText(text, { ignore: "[role=status], [role=status] *" });

export const type = (field: HTMLInputElement, value: string) =>
  fireEvent.change(field, { target: { value } });

export async function press(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(button(name));
  });
}

/** Opens the confirmation of a pick of this name, chosen from the list. */
export const choose = (name: string): Promise<void> => chooseFromList(name);

/** The search text, read by opening the list and leaving it. */
export async function searchKept(): Promise<string> {
  await press("Escolher um nome");
  const text = searchField().value;
  await press("Voltar");
  return text;
}

/**
 * Opens the correction of this saved name. With another name, registered in the
 * stand-in, chooses it, which leaves the confirmation open.
 */
export async function openCorrection(
  saved: string,
  chosen?: string,
): Promise<void> {
  const name = chosen?.trim();
  if (name !== undefined) register(name);
  await press(`Corrigir ${saved}`);
  if (name === undefined) return;
  type(correctionField(), name);
  await press(name);
}

/** The name shown under "Nome salvo:" in the open dialog. */
export const savedName = () =>
  screen.getByText("Nome salvo:").nextElementSibling?.textContent;

/** The name shown under "Nome novo:" in the confirmation. */
export const newName = () =>
  screen.getByText("Nome novo:").nextElementSibling?.textContent;

/** The hidden element that reads out changes. */
export const announcer = () =>
  document.querySelector<HTMLElement>('p[role="status"]')!;

/** Every sentence read out from now on, each as often as it is. */
export function listen(): () => string[] {
  const heard: string[] = [];
  const take = (records: MutationRecord[]) => {
    for (const record of records) {
      if (record.type === "characterData") {
        heard.push(record.target.textContent ?? "");
      }
      for (const node of record.addedNodes) {
        if (node.textContent) heard.push(node.textContent);
      }
    }
  };
  const observer = new MutationObserver(take);
  observer.observe(announcer(), {
    childList: true,
    subtree: true,
    characterData: true,
  });
  return () => {
    take(observer.takeRecords());
    return [...heard];
  };
}

export const TEXTS = {
  noDraft: "Não há ordem sorteada para 2027.",
  yourTurn: "É a sua vez!",
  disconnected:
    "Sem conexão com o draft. Esta página pode estar desatualizada. " +
    "Tentando de novo. Se demorar, recarregue a página.",
  paused: "Esta página parou de se atualizar, porque nada mudou em 30 minutos.",
  resume: "Voltar a atualizar",
  reconnected: "Conexão recuperada.",
  changed:
    "Este nome já tinha sido corrigido. Confira o nome salvo antes de tentar de novo.",
  nameTaken: "Este nome já é de outra escolha deste draft. Confira a grafia.",
  pickTaken: "Este nome já foi escolhido neste draft. Escolha outro.",
  turnOver: "Essa vez já tinha um nome salvo. O draft abaixo está atualizado.",
  pickFailed: "Não foi possível salvar a escolha. Tente novamente.",
  correctionFailed: "Não foi possível salvar a correção. Tente novamente.",
  undone: "O draft que você viu foi desfeito. Este é de um novo sorteio.",
};
