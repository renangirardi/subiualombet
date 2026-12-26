// Draws the season page with the section of the deaths of people in no list and
// held actions. Used by the tests of unlisted-death, with `useFakeDialog`.
import { act, render, screen, within } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { CaptainRoom } from "@/components/draft/CaptainRoom";
import type { CaptainView } from "@/lib/draft/captain";
import type { UnlistedDeath, UnlistedResult } from "@/lib/draft/unlistedDeath";
import {
  button,
  fill,
  press,
  recordCall,
  removeCall,
  setUpDeathRoom,
  withDeaths,
} from "@/testing/deathRoom.harness";

export const addCall = vi.fn<(data: FormData) => Promise<UnlistedResult>>();
export const dropCall = vi.fn<(data: FormData) => Promise<UnlistedResult>>();
const open = new Set<() => void>();

/** As `setUpDeathRoom`, with these actions ended and forgotten too. */
export function setUpUnlistedRoom(): void {
  // React ties every later transition to one that never ends.
  afterEach(async () => {
    await act(async () => open.forEach((end) => end()));
    open.clear();
    addCall.mockReset();
    dropCall.mockReset();
  });
  setUpDeathRoom();
}

/** As `hold` of the deaths, for these actions. */
export function holdUnlisted(action: typeof addCall) {
  let resolve!: (result: UnlistedResult) => void;
  const call = new Promise<UnlistedResult>((done) => (resolve = done));
  action.mockReturnValueOnce(call);
  open.add(() => resolve({ problem: null }));
  return async (problem: UnlistedResult["problem"], page = () => {}) => {
    await act(async () => {
      resolve({ problem });
      page();
    });
  };
}

type Options = Parameters<typeof withDeaths>[0] & {
  unlisted?: UnlistedDeath[];
};

export function withUnlisted(options: Options = {}) {
  const { unlisted = [], ...rest } = options;
  return { ...withDeaths(rest), unlisted };
}

export const TIM = { name: "Tim Maia", date: "2027-07-28" };
export const JO = { name: "Jô Soares", date: "2027-03-01" };

export function drawSection(
  view: CaptainView = withUnlisted(),
  { open: datesAreOpen = true, choose = vi.fn() } = {},
) {
  const deaths = {
    record: recordCall,
    remove: removeCall,
    open: datesAreOpen,
  };
  const unlisted = { record: addCall, remove: dropCall };
  const tree = (shown: CaptainView) => (
    <CaptainRoom
      view={shown}
      action={choose}
      deaths={deaths}
      unlisted={unlisted}
    />
  );
  const drawn = render(tree(view));
  return {
    ...drawn,
    page: (shown: CaptainView) => drawn.rerender(tree(shown)),
  };
}

export const UNLISTED_TEXTS = {
  none: "Ninguém por enquanto.",
  onList:
    "Este nome está em uma das quatro listas. Confira lá ou use “Registrar morte”.",
  noLetter: "Escreva um nome com pelo menos uma letra ou número.",
  tooLong: "O nome pode ter no máximo 80 caracteres.",
};

/** The section "Fora das listas". */
export const section = () =>
  screen.getByRole("heading", { name: "Fora das listas" }).parentElement!;
export const addButton = () => button("Registrar outra pessoa");
export const nameInput = () => screen.getByLabelText<HTMLInputElement>("Nome");
export const sectionStatus = () =>
  within(section()).getByRole("status").textContent;
export const namesShown = () =>
  [...section().querySelectorAll("li > span")].map((each) => each.textContent);

/** Opens the dialog, fills it and presses "Registrar". */
export async function add(name = "Tim Maia", date?: string): Promise<void> {
  await press(addButton());
  fill(nameInput(), name);
  if (date !== undefined) {
    fill(screen.getByLabelText("Data da morte"), date);
  }
  await press(button("Registrar"));
}
