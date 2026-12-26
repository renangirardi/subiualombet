// Draws the lists with their deaths and held actions. Used by the tests of
// death-record, with `useFakeDialog`.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { CaptainRoom } from "@/components/draft/CaptainRoom";
import type { CaptainView } from "@/lib/draft/captain";
import type { Death, DeathResult } from "@/lib/draft/death";
import { overOf, PICKS } from "@/testing/captainRoom.harness";

export const recordCall = vi.fn<(data: FormData) => Promise<DeathResult>>();
export const removeCall = vi.fn<(data: FormData) => Promise<DeathResult>>();
const open = new Set<() => void>();

/** The day of the Brief's examples, and held actions ended after each test. */
export function setUpDeathRoom(): void {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-07-28T15:00:00Z"));
  });
  // React ties every later transition to one that never ends.
  afterEach(async () => {
    await act(async () => open.forEach((end) => end()));
    open.clear();
    recordCall.mockReset();
    removeCall.mockReset();
    vi.useRealTimers();
  });
}

/**
 * Holds the next call of this action. The returned function answers it, with the
 * page the action sends along, if one is given.
 */
export function hold(action: typeof recordCall) {
  let resolve!: (result: DeathResult) => void;
  const call = new Promise<DeathResult>((done) => (resolve = done));
  action.mockReturnValueOnce(call);
  open.add(() => resolve({ problem: null }));
  return async (problem: DeathResult["problem"], page = () => {}) => {
    await act(async () => {
      resolve({ problem });
      page();
    });
  };
}

type Options = Parameters<typeof overOf>[0] & {
  deaths?: Death[];
  year?: number;
};

export function withDeaths(options: Options = {}) {
  const { deaths = [], year = 2027, ...rest } = options;
  return { ...overOf(rest), year, deaths };
}

export function dead(...numbers: number[]): Death[] {
  return numbers.map((number) => ({ number, date: "2027-07-28" }));
}

export function drawLists(
  view: CaptainView = withDeaths(),
  { open: datesAreOpen = true, choose = vi.fn() } = {},
) {
  const actions = {
    record: recordCall,
    remove: removeCall,
    open: datesAreOpen,
  };
  const tree = (shown: CaptainView) => (
    <CaptainRoom view={shown} action={choose} deaths={actions} />
  );
  const drawn = render(tree(view));
  return {
    ...drawn,
    page: (shown: CaptainView) => drawn.rerender(tree(shown)),
  };
}

export { PICKS };

export const TEXTS = {
  alreadyRecorded:
    "Esta morte já estava registrada com outra data. Confira na lista.",
  changed: "Este registro já tinha mudado. Confira a data antes de desfazer.",
  undone: "O draft que você viu foi desfeito. Este é de um novo sorteio.",
  recordFailed: "Não foi possível registrar a morte. Tente novamente.",
  undoFailed: "Não foi possível desfazer o registro. Tente novamente.",
};

export const button = (name: string) => screen.getByRole("button", { name });
export const queryButton = (name: string) =>
  screen.queryByRole("button", { name });
export const recordButton = () => button("Registrar morte");
export const undoButton = (name: string) =>
  button(`Desfazer o registro da morte de ${name}`);
export const dialog = () => screen.queryByRole<HTMLDialogElement>("dialog");
export const alerts = () =>
  screen.queryAllByRole("alert").map((each) => each.textContent);
export const status = () => screen.getByRole("status").textContent;
export const heading = () => screen.getByRole("heading", { level: 1 });
export const personField = () =>
  screen.getByLabelText<HTMLSelectElement>("Nome");
export const dateField = () =>
  screen.getByLabelText<HTMLInputElement>("Data da morte");

export async function press(element: HTMLElement): Promise<void> {
  await act(async () => {
    fireEvent.click(element);
  });
}

export async function escape(): Promise<void> {
  await act(async () => {
    dialog()!.dispatchEvent(new Event("cancel", { cancelable: true }));
  });
}

export function fill(field: HTMLElement, value: string): void {
  fireEvent.change(field, { target: { value } });
}

/** Opens the dialog, chooses this turn and date, and presses "Registrar". */
export async function record(turn = 1, date?: string): Promise<void> {
  await press(recordButton());
  fill(personField(), String(turn));
  if (date !== undefined) fill(dateField(), date);
  await press(button("Registrar"));
}

/** Presses "Desfazer" of this name and confirms. */
export async function undo(name: string): Promise<void> {
  await press(undoButton(name));
  await press(button("Sim, desfazer"));
}
