"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { PickResult } from "@/lib/draft/draftState";
import type { ShownTurn } from "@/lib/draft/listClosing";
import type { AddNamesResult } from "@/lib/names/nameSaving";
import { ConfirmPick } from "./ConfirmPick";
import { useDraftPick } from "./useDraftPick";
import { useRegistrationCall } from "./useRegistrationCall";

export type RegisterName = (formData: FormData) => Promise<AddNamesResult>;

type PickControls = Pick<
  ReturnType<typeof useDraftPick>,
  | "listed"
  | "openList"
  | "closeList"
  | "choose"
  | "problem"
  | "pending"
  | "button"
> & {
  /** Registers a name from the list. */
  register: RegisterName;
  /** The registration on its way, if any, whichever list sent it. */
  registration: ReturnType<typeof useRegistrationCall>;
  /** Whether the list or the confirmation is open. */
  asking: boolean;
};

// Without a provider the board only shows.
const PickContext = createContext<PickControls>({
  listed: null,
  openList: () => {},
  closeList: () => {},
  choose: () => {},
  problem: null,
  pending: false,
  button: { current: null },
  register: async () => ({ problem: "failed" }),
  registration: { sending: false, start: () => null },
  asking: false,
});

export const usePickControls = () => useContext(PickContext);

type Props = {
  action: (formData: FormData) => Promise<PickResult>;
  addNames: RegisterName;
  /** The draft and turn shown, on a page that changes by itself. */
  shown?: ShownTurn;
  children: ReactNode;
};

/**
 * The picking on a draft's page: the list, the confirmation, the message and
 * the focus. It goes around the board, to outlive the button and the board.
 */
export function PickProvider({ action, addNames, shown, children }: Props) {
  const { confirming, confirm, back, ...pick } = useDraftPick(action, shown);
  const { listed, openList, closeList, choose } = pick;
  const { problem, pending, button } = pick;
  const registration = useRegistrationCall();
  const asking = confirming !== null || listed !== null;
  const controls = { listed, openList, closeList, choose, problem, pending };
  return (
    <PickContext
      value={{
        ...controls,
        button,
        register: addNames,
        registration,
        asking,
      }}
    >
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
