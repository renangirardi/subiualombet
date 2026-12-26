// Draws a board with its corrections, and drives the correction's dialog. Used
// by the component tests of the correction, with `useFakeDialog`.
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, vi } from "vitest";
import { CorrectionProvider } from "@/components/draft/CorrectionProvider";
import { DraftBoard } from "@/components/draft/DraftBoard";
import { PickProvider } from "@/components/draft/PickProvider";
import { TURN_LINE_ID } from "@/components/draft/titleIds";
import type { CorrectionResult, PickResult } from "@/lib/draft/draftState";
import { register, searchField } from "@/testing/pickList.harness";

const PLAYERS = ["Caio", "Ana", "Duda", "Bia"].map((name, index) => ({
  position: index + 1,
  name,
  imageUrl: null,
  listPosition: index,
}));
export const STARTED = "2027-01-05T12:00:00.000Z";
export const AGAIN = "2027-01-05T12:05:00.000Z";

export const action = vi.fn<(data: FormData) => Promise<CorrectionResult>>();
export const pickAction = vi.fn<(data: FormData) => Promise<PickResult>>();

// React ties every later transition to one that never ends, so each call left
// unanswered by a test is ended after it.
const open = new Set<() => void>();
/** Ends the latest call made to `slow`. */
export let answer!: (problem: CorrectionResult["problem"]) => void;
export const slow = () =>
  new Promise<CorrectionResult>((resolve) => {
    answer = (problem) => resolve({ problem });
    open.add(() => resolve({ problem: null }));
  });
export function endOpenCalls(): void {
  afterEach(async () => {
    await act(async () => open.forEach((end) => end()));
    open.clear();
  });
}

export type Board = { picks?: string[]; startedAt?: string; onTurn?: boolean };

/** Caio's board: his turns are 1, 8 and 9. */
export const board = ({
  picks = ["Pele", "Zico"],
  startedAt = STARTED,
  onTurn = false,
}: Board = {}) => (
  <DraftBoard
    year={2027}
    startedAt={startedAt}
    players={PLAYERS}
    picks={picks}
    onTurn={onTurn}
    ownPosition={1}
  />
);

export function draw(
  answer: () => Promise<CorrectionResult> = () =>
    Promise.resolve({ problem: null }),
  first: Board = {},
) {
  action.mockReset().mockImplementation(answer);
  const page = (content: ReactNode) => (
    <CorrectionProvider action={action}>
      <PickProvider
        action={pickAction}
        addNames={async () => ({ problem: "failed" })}
      >
        {content}
      </PickProvider>
    </CorrectionProvider>
  );
  const view = render(page(board(first)));
  const show = (content: ReactNode) => view.rerender(page(content));
  return { ...view, show };
}

export const button = (name: string) => screen.getByRole("button", { name });
export const correct = (name = "Pele") => button(`Corrigir ${name}`);
export const save = () => button("Salvar correção");
export const back = () => button("Voltar");
export const dialog = () => screen.queryByRole<HTMLDialogElement>("dialog");
/** The search of the correction's list. */
export const field = searchField;
/** The name shown under "Nome novo:" in the confirmation. */
export const newName = () =>
  screen.getByText("Nome novo:").nextElementSibling?.textContent;
export const alert = () => screen.queryByRole("alert");
export const turnLine = () => document.getElementById(TURN_LINE_ID);
export const focused = () => document.activeElement;
export const sent = (call = 0) =>
  Object.fromEntries(action.mock.calls[call][0].entries());

export const type = (value: string) =>
  fireEvent.change(field(), { target: { value } });

/** Presses "Salvar correção"; `meanwhile` is the page the answer brings. */
export async function press(meanwhile = () => {}) {
  await act(async () => {
    fireEvent.click(save());
    meanwhile();
  });
}

/**
 * Opens the list, searches and presses this name, which leaves the confirmation
 * open. It is registered in the stand-in, so the test needs `useFakeNames`.
 */
export async function choose(value: string, saved = "Pele") {
  const name = value.trim();
  register(name);
  await act(async () => {
    fireEvent.click(correct(saved));
  });
  type(name);
  await act(async () => {
    fireEvent.click(button(name));
  });
}

export async function send(value = "Edson", meanwhile = () => {}) {
  await choose(value);
  await press(meanwhile);
}

/** Escape, as a browser tells it; false when the dialog held it. */
export function escape(): boolean {
  const event = new Event("cancel", { cancelable: true });
  act(() => {
    dialog()!.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

export const answers = (problem: CorrectionResult["problem"]) => () =>
  Promise.resolve({ problem });

export const TEXTS = {
  no_letter: "Escreva um nome com pelo menos uma letra ou número.",
  too_long: "O nome pode ter no máximo 80 caracteres.",
  name_taken: "Este nome já é de outra escolha deste draft. Confira a grafia.",
  changed:
    "Este nome já tinha sido corrigido. Confira o nome salvo antes de tentar de novo.",
  failed: "Não foi possível salvar a correção. Tente novamente.",
  undone: "O draft que você viu foi desfeito. Este é de um novo sorteio.",
};
