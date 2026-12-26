// `/names` as a friend uses it, over actions that answer when told to. As in
// Next, the names the server sends again land in the same commit as the answer.
// The test file that imports this mocks `useRouter` and uses `useFakeDialog`.
// Every request it starts must be answered: React holds back later transitions
// behind one that never ends, in the tests after it too.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { startTransition, useState } from "react";
import { vi } from "vitest";
import { NightView } from "@/components/auth/NightView";
import { NameRegister } from "@/components/names/NameRegister";
import type { AddNamesResult, RemoveNameResult } from "@/lib/names/nameSaving";

export const NAMES = ["Pelé", "Pelle", "Zico"];

type Reply<Result> = { result: Result; names?: string[] };

/** An action that waits, and then changes the page's names when asked to. */
function held<Result>(showNames: (names: string[]) => void) {
  let resolve: (reply: Reply<Result>) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const action = vi.fn(async (data: FormData): Promise<Result> => {
    void data;
    const reply = await new Promise<Reply<Result>>((done, lost) => {
      resolve = done;
      reject = lost;
    });
    if (reply.names) {
      const { names } = reply;
      startTransition(() => showNames(names));
    }
    return reply.result;
  });
  return {
    action,
    answer: (result: Result, names?: string[]) =>
      act(async () => resolve({ result, names })),
    lose: () => act(async () => reject(new TypeError("Failed to fetch"))),
  };
}

export function openNamesPage(initial: string[] = NAMES) {
  let names = initial;
  let show: (next: string[]) => void = () => {};
  const showNames = (next: string[]) => {
    names = next;
    show(next);
  };
  const removal = held<RemoveNameResult>(showNames);
  const addition = held<AddNamesResult>(showNames);

  function Page() {
    const [shown, setShown] = useState(initial);
    show = setShown;
    return (
      <NightView>
        <NameRegister
          names={shown}
          action={addition.action}
          removeAction={removal.action}
        />
      </NightView>
    );
  }

  const view = render(<Page />);

  return {
    ...view,
    remove: removal.action,
    add: addition.action,
    /** The removal is done: the page arrives without that name, or as given. */
    removed: (name: string, left = names.filter((each) => each !== name)) =>
      removal.answer({ problem: null }, left),
    failed: () => removal.answer({ problem: "failed" }),
    signedOut: () => removal.answer({ problem: "signed_out" }),
    /** The removal's call never arrives. */
    lost: removal.lose,
    /** The registration is done, and the page arrives with these names. */
    registered: (left: string[]) =>
      addition.answer(
        { problem: null, added: 1, repeated: [], invalid: [] },
        left,
      ),
  };
}

export const searchField = () =>
  screen.getByRole<HTMLInputElement>("searchbox", { name: "Buscar um nome" });

export const search = (text: string) =>
  fireEvent.change(searchField(), { target: { value: text } });

export const remover = (name: string) =>
  screen.getByRole("button", { name: `Remover ${name}` });

export const removers = () =>
  screen.queryAllByRole("button", { name: /^Remover / });

export const listedNames = () =>
  screen
    .queryAllByRole("listitem")
    .map((item) => item.querySelector("span")?.textContent ?? item.textContent);

/** The status below the search: the form has one of its own. */
export const searchStatus = () =>
  screen.getAllByRole("status").find((each) => !each.closest("form"))!;

export const alerts = () => screen.queryAllByRole("alert");

export const dialog = () =>
  screen.queryByRole("dialog", { name: "Remover este nome da lista?" });

/** As a person does it: the button takes the focus, then is pressed. */
export function press(element: HTMLElement) {
  act(() => element.focus());
  fireEvent.click(element);
}

export const button = (name: string) => screen.getByRole("button", { name });

/** Searches, asks to remove the name and says yes. */
export function askAndConfirm(name: string, text = "pel") {
  search(text);
  press(remover(name));
  press(button("Sim, remover"));
}

export const escape = () =>
  fireEvent(dialog()!, new Event("cancel", { cancelable: true }));
