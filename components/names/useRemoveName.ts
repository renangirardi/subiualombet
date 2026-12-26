import { useRouter } from "next/navigation";
import { useState, type RefObject } from "react";
import { useConfirmedAction } from "@/components/draft/useConfirmedAction";
import type { RemoveNameResult } from "@/lib/names/nameSaving";

export type RemoveNameAction = (
  formData: FormData,
) => Promise<RemoveNameResult>;

/** What the last removal came to. */
export type Removal = { name: string; problem: null | "failed" };

/** Where the focus can land after a removal. */
export type Landings = {
  heading: RefObject<HTMLHeadingElement | null>;
  field: RefObject<HTMLInputElement | null>;
  list: RefObject<HTMLUListElement | null>;
};

function send(name: string, action: RemoveNameAction) {
  const data = new FormData();
  data.set("name", name);
  // A call that never reaches the server is a failed removal too.
  return action(data).catch(() => ({ problem: "failed" as const }));
}

/** The "Remover" of this name, while the search shows it. */
function removerOf(list: HTMLUListElement | null, name: string) {
  const buttons = list?.querySelectorAll<HTMLButtonElement>("[data-remove]");
  return [...(buttons ?? [])].find((each) => each.dataset.remove === name);
}

/**
 * A removal: its confirmation, its call and what came of it. `blocked` while a
 * registration is on its way.
 */
export function useRemoveName(
  action: RemoveNameAction,
  { heading, field, list }: Landings,
  blocked: boolean,
) {
  const [outcome, setOutcome] = useState<Removal | null>(null);
  const router = useRouter();

  // To the button the question came from, until there is an answer.
  function focusOutcome(button: HTMLButtonElement | null) {
    if (!outcome) return button?.focus();
    const remover = outcome.problem && removerOf(list.current, outcome.name);
    // The search field goes with the last name.
    (remover || field.current || heading.current)?.focus();
  }

  const confirmed = useConfirmedAction<string, RemoveNameResult>({
    send: (name) => send(name, action),
    onAsk: () => setOutcome(null),
    onAnswer: ({ problem }, name) => {
      if (problem === "signed_out") return router.replace("/");
      setOutcome({ name, problem });
    },
    focusOutcome,
  });

  function ask(name: string, from: HTMLButtonElement) {
    if (!blocked) confirmed.ask(name, from);
  }

  const forget = () => setOutcome(null);
  return { ...confirmed, ask, outcome, forget };
}
