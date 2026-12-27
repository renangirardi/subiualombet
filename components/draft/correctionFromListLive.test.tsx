// Criterion 5 of docs/features/correction-from-list.md: each answer, and what
// happens around the open dialog, on a page whose updates the test holds.
import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { textOf } from "@/testing/announcement.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  TEXTS,
  TWENTY,
  alert,
  announcer,
  boardOf,
  button,
  correctAction,
  correctionField,
  dialog,
  drawLive,
  focused,
  holdAction,
  last,
  listen,
  networkBack,
  newName,
  onScreen,
  openCorrection,
  press,
  savedName,
  search,
  setUpFakeRoute,
  tick,
  turnLine,
  update,
} from "@/testing/liveDraft.harness";
import { register } from "@/testing/pickList.harness";
import { listed } from "@/testing/pickRegister.harness";

setUpFakeDialog();
setUpFakeRoute();

const NOT_REGISTERED =
  "Este nome não está na lista. Escolha outro ou cadastre este.";

/** Caio's board, with his pick 1 under this name. */
const named = (name: string, ...more: string[]) =>
  boardOf({ picks: [name, ...more] });
const save = () => press("Salvar correção");

/** The list of pick 1 open, or with `chosen` the confirmation. */
async function correcting(chosen?: string, ...registered: string[]) {
  register("Pele", ...registered);
  const view = drawLive(named("Pele"));
  await openCorrection("Pele", chosen);
  return view;
}

describe("correction-from-list criterion 5: the answer not_registered", () => {
  async function refused() {
    await correcting("Edson");
    const answer = holdAction(correctAction);
    await save();
    await answer("not_registered");
  }

  it("stays on the confirmation, with the message before its buttons and focus on Voltar", async () => {
    await refused();
    const message = screen.getByRole("alert");
    expect(message.textContent).toBe(NOT_REGISTERED);
    expect(dialog()!.contains(message)).toBe(true);
    expect(
      message.nextElementSibling!.contains(button("Salvar correção")),
    ).toBe(true);
    expect(newName()).toBe("Edson");
    expect(focused()).toBe(button("Voltar"));
  });

  it("is told in that turn when it arrives after the dialog was left", async () => {
    await correcting("Edson");
    const answer = holdAction(correctAction);
    await save();
    await tick(10_000);
    await press("Voltar");
    await answer("not_registered");
    expect(dialog()).toBeNull();
    const message = screen.getByRole("alert");
    expect(message.textContent).toBe(NOT_REGISTERED);
    expect(message.closest("li")).toBe(button("Corrigir Pele").closest("li"));
  });

  it("is said as `changed` when the saved name changed on the way", async () => {
    await correcting("Edson");
    const answer = holdAction(correctAction);
    await save();
    await update(named("Pelé"));
    await answer("not_registered");
    expect(alert()).toBe(TEXTS.changed);
    expect(savedName()).toBe("Pelé");
    expect(focused()).toBe(button("Voltar"));
  });

  it("leaves the list to choose another name after Voltar", async () => {
    await refused();
    await press("Voltar");
    await press("Corrigir Pele");
    expect(correctionField().value).toBe("Pele");
    expect(alert()).toBeNull();
  });
});

describe("correction-from-list criterion 5: the list as the draft changes under it", () => {
  it("moves name, mark and search to the new saved name while the search has the old one", async () => {
    await correcting(undefined, "Pelé");
    await update(named("Pelé"));
    expect(savedName()).toBe("Pelé");
    expect(correctionField().value).toBe("Pelé");
    expect(listed()).toEqual(["Pele", "Pelé Nome salvo"]);
    expect(alert()).toBeNull();
    expect(correctAction).not.toHaveBeenCalled();
  });

  it("moves name and mark, keeping other text in the search", async () => {
    await correcting(undefined, "Pelé");
    search("Pe");
    await update(named("Pelé"));
    expect(savedName()).toBe("Pelé");
    expect(correctionField().value).toBe("Pe");
    expect(listed()).toEqual(["Pele", "Pelé Nome salvo"]);
    expect(alert()).toBeNull();
  });

  it("changes the mark as another pick takes and frees a name, keeping focus on it", async () => {
    await correcting(undefined, "Gal");
    search("");
    const gal = button("Gal");
    gal.focus();
    await update(named("Pele", "Gal"));
    expect(gal.textContent).toBe("Gal Já escolhido");
    expect(gal.getAttribute("aria-disabled")).toBe("true");
    expect(focused()).toBe(gal);
    await update(named("Pele", "Zico"));
    expect(gal.textContent).toBe("Gal");
    expect(gal.getAttribute("aria-disabled")).toBeNull();
    expect(focused()).toBe(gal);
  });

  it("stays through a notice and the draft's other picks, the 20th included", async () => {
    await correcting();
    search("Pe");
    for (let lost = 0; lost < 8; lost++) {
      await tick(2000);
      if (!last().answered) await act(async () => last().lose());
    }
    expect(
      onScreen(
        "Sem conexão com o draft. Esta página pode estar desatualizada.",
      ),
    ).not.toBeNull();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await networkBack();
    await update(named("Pele", ...TWENTY.slice(1)));
    expect(onScreen("Nome 20")).not.toBeNull();
    expect(correctionField().value).toBe("Pe");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(focused()).toBe(correctionField());
  });

  it("stays when another friend signs in on this browser, and a correction gets `failed`", async () => {
    await correcting(undefined, "Edson");
    await update(boardOf({ picks: ["Pele"], own: 2 }));
    search("");
    await press("Edson");
    const answer = holdAction(correctAction);
    await save();
    await answer("failed");
    expect(alert()).toBe(TEXTS.correctionFailed);
    expect(focused()).toBe(button("Salvar correção"));
  });

  it.each(["the list", "the confirmation"])(
    "closes %s as `undone` when the draft is replaced",
    async (step) => {
      await correcting(step === "the list" ? undefined : "Edson");
      await update(boardOf({ startedAt: AGAIN }));
      expect(dialog()).toBeNull();
      expect(alert()).toBe(TEXTS.undone);
      expect(focused()).toBe(turnLine());
      expect(correctAction).not.toHaveBeenCalled();
    },
  );

  it.each(["the list", "the confirmation"])(
    "closes %s with no message when the pick is deleted by hand",
    async (step) => {
      await correcting(step === "the list" ? undefined : "Edson");
      await update(boardOf());
      expect(dialog()).toBeNull();
      expect(alert()).toBeNull();
      expect(focused()).toBe(turnLine());
    },
  );

  it.each(["the list", "the confirmation"])(
    "sends the browser to `/` when the session is lost in %s",
    async (step) => {
      const replace = vi.fn();
      vi.stubGlobal("location", { replace });
      await correcting(step === "the list" ? undefined : "Edson");
      await tick(2000);
      await act(async () => last().respond(401, { error: "NOT_SIGNED_IN" }));
      expect(replace).toHaveBeenCalledExactlyOnceWith("/");
    },
  );

  it("starts the next correction on the list, not on the last confirmation", async () => {
    await correcting("Edson");
    await update(boardOf({ startedAt: AGAIN, picks: ["Zico"] }));
    await openCorrection("Zico");
    expect(correctionField().value).toBe("Zico");
    expect(screen.queryByText("Salvar esta correção?")).toBeNull();
  });

  it("announces nothing in either step or between them, and tells it after", async () => {
    register("Pele", "Edson");
    drawLive(named("Pele"));
    const heard = listen();
    await openCorrection("Pele");
    await update(named("Pele", "Zico"));
    search("");
    await act(async () => fireEvent.click(button("Edson")));
    await tick(0);
    await update(named("Pele", "Zico", "Elis"));
    expect(heard()).toEqual([]);
    expect(announcer().textContent).toBe("");
    await press("Voltar");
    expect(textOf(dialog()!)).toBe(
      "Novas escolhas:Ana escolheu: ZicoDuda escolheu: ElisAgora é a vez de: Bia.Continuar",
    );
    expect(heard()).toEqual([]);
  });
});

// The exception of 2026-12-26 in docs/features/correction-from-list.md, "What
// happens around the open dialog": when what the friend is on leaves the list as
// the saved name changes, focus goes to the search.
describe("correction-from-list criterion 5: focus as the saved name changes", () => {
  async function onList(saved: string) {
    register("Pele", "Zico", "Edson");
    drawLive(named(saved, "Zico"));
    await press(`Corrigir ${saved}`);
  }

  it("focuses the search when the text that follows drops the focused name", async () => {
    await onList("Pele");
    const name = button("Pele Nome salvo");
    name.focus();
    expect(focused()).toBe(name);
    await update(named("Edson", "Zico"));
    expect(correctionField().value).toBe("Edson");
    expect(focused()).toBe(correctionField());
  });

  it("focuses the search too when another window was the active one", async () => {
    await onList("Pele");
    const name = button("Pele Nome salvo");
    name.focus();
    // The browser says focus left, though the page still has it on the name.
    fireEvent.focusOut(name);
    expect(focused()).toBe(name);
    await update(named("Edson", "Zico"));
    expect(name.isConnected).toBe(false);
    expect(focused()).toBe(correctionField());
  });

  it("does not take focus back once the friend has left the name", async () => {
    await onList("Pele");
    const name = button("Pele Nome salvo");
    name.focus();
    // As a click on an empty part of the dialog does.
    act(() => name.blur());
    await update(named("Edson", "Zico"));
    expect(name.isConnected).toBe(false);
    expect(focused()).toBe(document.body);
  });

  it("focuses the search when the focused button to use a spelling goes", async () => {
    await onList("Pele");
    search("Pelé");
    const use = button("Usar a grafia “Pelé”");
    use.focus();
    expect(focused()).toBe(use);
    // Another tab saved the same spelling, so there is nothing left to use.
    await update(named("Pelé", "Zico"));
    expect(savedName()).toBe("Pelé");
    expect(focused()).toBe(correctionField());
  });
});
