// Stands in for the registered names of `GET /api/names`, and chooses from the
// list that shows them. Used by the component tests of the picking.
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

const registered: string[] = [];

/** Adds names to the ones the route answers with, in the order added. */
export function register(...names: string[]): void {
  registered.push(...names.filter((name) => !registered.includes(name)));
}

export const namesResponse = () =>
  Promise.resolve({
    status: 200,
    json: async () => ({ names: [...registered] }),
  });

export function forgetNames(): void {
  registered.length = 0;
}

export function useFakeNames(): void {
  beforeEach(() => {
    forgetNames();
    vi.stubGlobal("fetch", vi.fn(namesResponse));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });
}

export const searchField = () =>
  screen.getByLabelText<HTMLInputElement>("Buscar um nome");

export const search = (text: string) =>
  fireEvent.change(searchField(), { target: { value: text } });

/** Presses "Escolher um nome" and lets the names arrive. */
export async function openList(): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Escolher um nome" }));
  });
}

/** Opens the list, searches and presses the name, which is registered. */
export async function chooseFromList(name: string, text = name): Promise<void> {
  register(name);
  await openList();
  // A call still on its way keeps the list closed.
  if (!screen.queryByLabelText("Buscar um nome")) return;
  search(text);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

export type NamesRequest = {
  init: RequestInit;
  signal: AbortSignal;
  /** Answers with these names, even once the request was abandoned. */
  answer: (...names: string[]) => Promise<void>;
  respond: (status: number, body?: unknown) => Promise<void>;
  lose: () => Promise<void>;
};

/**
 * From now on holds each request for the names, to be answered by the test, and
 * returns those made. Any other address goes where it went before.
 */
export function holdNames(): NamesRequest[] {
  const asked: NamesRequest[] = [];
  const others = globalThis.fetch;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit) => {
      if (url !== "/api/names") return others(url, init);
      return new Promise((resolve, reject) => {
        const respond = (status: number, body?: unknown) =>
          act(async () => resolve({ status, json: async () => body }));
        asked.push({
          init,
          signal: init.signal!,
          respond,
          answer: (...names) => respond(200, { names }),
          lose: () => act(async () => reject(new TypeError("Failed to fetch"))),
        });
      });
    }),
  );
  return asked;
}
