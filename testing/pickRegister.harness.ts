// Registering from the search on the draft's live page. Used with
// `@/testing/liveDraft.harness` and `setUpFakeDialog`.
import { act, screen, within } from "@testing-library/react";
import { vi } from "vitest";
import type { AddNamesResult } from "@/lib/names/nameSaving";
import {
  boardOf,
  button,
  dialog,
  drawLive,
  namesAction,
  openList,
  search,
} from "@/testing/liveDraft.harness";

export const added: AddNamesResult = {
  problem: null,
  added: 1,
  repeated: [],
  invalid: [],
};
export const repeated = (name: string): AddNamesResult => ({
  problem: null,
  added: 0,
  repeated: [name],
  invalid: [],
});
export const FAILED = "Não foi possível cadastrar o nome. Tente novamente.";
export const HINT =
  "Confira a grafia: ainda não dá para corrigir nem remover um nome da lista.";

export const sent = () =>
  namesAction.mock.calls.map(([data]) => [...data.entries()]);
export const offer = (name: string) => button(`Cadastrar e escolher “${name}”`);
export const offered = () =>
  screen.queryByRole("button", { name: /^Cadastrar/ });
export const alert = () => screen.queryByRole("alert")?.textContent ?? null;
export const confirmation = () =>
  screen.queryByRole("dialog", { name: "Confirmar esta escolha?" });
export const listed = () =>
  within(dialog()!)
    .queryAllByRole("listitem")
    .map((each) => each.textContent);

export async function searching(text: string, picks: string[] = []) {
  // Caio's turns are 1 and 8: with 7 picks it is his again.
  const board = picks.length
    ? boardOf({
        picks: [...picks, "a", "b", "c", "d", "e", "f", "g"].slice(0, 7),
      })
    : boardOf();
  const view = drawLive(board);
  await openList();
  search(text);
  return view;
}

/** Holds the action; the returned function answers it. */
export function held() {
  let resolve!: (answer: AddNamesResult) => void;
  let reject!: (error: Error) => void;
  namesAction.mockReturnValue(
    new Promise((done, failed) => {
      resolve = done;
      reject = failed;
    }),
  );
  return {
    answer: (answer: AddNamesResult) => act(async () => resolve(answer)),
    lose: () => act(async () => reject(new TypeError("Failed to fetch"))),
  };
}

export const replace = vi.fn();
export function watchLocation() {
  replace.mockReset();
  vi.stubGlobal("location", { replace });
}
