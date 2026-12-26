// Draws the captains' page with a held action. Used by the tests of
// captain-choice, with `useFakeDialog`.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { CaptainRoom } from "@/components/draft/CaptainRoom";
import {
  overView,
  type CaptainResult,
  type CaptainView,
} from "@/lib/draft/captain";

export const STARTED = "2027-01-05T12:00:00.000Z";
export const NEWER = "2027-01-05T12:05:00.000Z";
/** Twenty names, turn by turn; Caio's are turns 1, 8, 9, 16 and 17. */
export const PICKS = Array.from({ length: 20 }, (_, i) => `Famoso ${i + 1}`);

type Options = {
  /** The place of the friend looking; Caio's is 1. */
  own?: number | null;
  /** The turn of each place's captain, Caio's first. */
  captains?: (number | null)[];
  startedAt?: string;
  picks?: string[];
  names?: string[];
};

export function overOf(options: Options = {}) {
  const { own = 1, captains = [], startedAt = STARTED } = options;
  const { picks = PICKS, names = ["Caio", "Ana", "Duda", "Bia"] } = options;
  const players = names.map((name, index) => ({
    position: index + 1,
    name,
    imageUrl: null,
    listPosition: index,
  }));
  const stored = players.map(({ position }) => ({
    position,
    number: captains[position - 1] ?? null,
  }));
  const board = { year: 2027, startedAt, players, picks, onTurn: false };
  return overView({ ...board, ownPosition: own }, stored);
}

export const action = vi.fn<(data: FormData) => Promise<CaptainResult>>();
const open = new Set<() => void>();

// React ties every later transition to one that never ends.
export function setUpHeldAction(): void {
  afterEach(async () => {
    await act(async () => open.forEach((end) => end()));
    open.clear();
    action.mockReset();
    vi.useRealTimers();
  });
}

/**
 * Holds the next call. The returned function answers it, with the page the
 * action sends along, if one is given.
 */
export function holdAction() {
  let resolve!: (result: CaptainResult) => void;
  const call = new Promise<CaptainResult>((done) => (resolve = done));
  action.mockReturnValueOnce(call);
  open.add(() => resolve({ problem: null }));
  return async (problem: CaptainResult["problem"], page = () => {}) => {
    await act(async () => {
      resolve({ problem });
      page();
    });
  };
}

export function drawRoom(view: CaptainView = overOf()) {
  const tree = (shown: CaptainView) => (
    <CaptainRoom view={shown} action={action} />
  );
  const drawn = render(tree(view));
  return {
    ...drawn,
    page: (shown: CaptainView) => drawn.rerender(tree(shown)),
  };
}

export const button = (name: string) => screen.getByRole("button", { name });
export const chooseButton = (name: string) =>
  button(`Escolher ${name} como capitão`);
export const buttons = () => screen.queryAllByRole("button");
export const dialog = () => screen.queryByRole<HTMLDialogElement>("dialog");
export const alert = () => screen.queryByRole("alert")?.textContent ?? null;
export const heading = () => screen.getByRole("heading", { level: 1 });
export const captainLine = () => document.getElementById("draft-captain");

export async function press(element: HTMLElement): Promise<void> {
  await act(async () => {
    fireEvent.click(element);
  });
}

/** Escape, as the browser tells a modal dialog of it. */
export async function escape(): Promise<void> {
  await act(async () => {
    dialog()!.dispatchEvent(new Event("cancel", { cancelable: true }));
  });
}

/** Presses "Escolher" of this name and confirms. */
export async function confirmName(name: string): Promise<void> {
  await press(chooseButton(name));
  await press(button("Confirmar capitão"));
}

export const TEXTS = {
  alreadyChosen:
    "Você já tinha escolhido seu capitão, e a escolha é definitiva.",
  failed: "Não foi possível salvar o capitão. Tente novamente.",
  undone: "O draft que você viu foi desfeito. Este é de um novo sorteio.",
};
