"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { PickResult } from "@/lib/draft/draftState";
import { ConfirmPick } from "./ConfirmPick";
import { useDraftPick } from "./useDraftPick";

type PickControls = Pick<
  ReturnType<typeof useDraftPick>,
  "choose" | "problem" | "pending" | "button"
> & {
  /** Whether the confirmation is open. */
  asking: boolean;
};

// Without a provider the board only shows.
const PickContext = createContext<PickControls>({
  choose: () => {},
  problem: null,
  pending: false,
  button: { current: null },
  asking: false,
});

export const usePickControls = () => useContext(PickContext);

type Props = {
  action: (formData: FormData) => Promise<PickResult>;
  /** The draft and turn shown, on a page that changes by itself. */
  turn?: string;
  children: ReactNode;
};

/**
 * The picking on a draft's page: the confirmation, the message and the focus.
 * It goes around the board, to outlive the field and the board itself.
 */
export function PickProvider({ action, turn, children }: Props) {
  const { confirming, confirm, back, ...pick } = useDraftPick(action, turn);
  const { choose, problem, pending, button } = pick;
  const asking = confirming !== null;
  return (
    <PickContext value={{ choose, problem, pending, button, asking }}>
      {children}
      {confirming !== null && (
        <ConfirmPick
          name={confirming.name}
          pending={pending}
          onConfirm={() => confirm(confirming)}
          onBack={back}
        />
      )}
    </PickContext>
  );
}
