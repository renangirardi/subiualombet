// Criterion 4 of docs/features/correction-from-list.md, on the draft's live
// page: registering the right name from the list of a correction.
import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  boardOf,
  correctAction,
  correctionField,
  dialog,
  drawLive,
  focused,
  namesAction,
  newName,
  openList,
  pickAction,
  press,
  queryButton,
  search,
  setUpFakeRoute,
  tick,
} from "@/testing/liveDraft.harness";
import { holdNames, register } from "@/testing/pickList.harness";
import {
  FAILED,
  added,
  alert,
  held,
  listed,
  offer,
  offered,
  repeated,
  sent,
} from "@/testing/pickRegister.harness";

setUpFakeDialog();
setUpFakeRoute();

const QUESTION = "Salvar esta correção?";
const confirmation = () => screen.queryByRole("dialog", { name: QUESTION });
const list = () => screen.queryByRole("dialog", { name: "Corrigir a grafia" });
const spellingLabel = (name: string) => `Usar a grafia “${name}”`;
const registerLabel = (name: string) => `Cadastrar e escolher “${name}”`;
const escape = () =>
  act(async () => {
    fireEvent(dialog()!, new Event("cancel", { cancelable: true }));
  });

/** Caio's board: his picks are turns 1 and 8. */
const picked = (first: string, ...others: string[]) =>
  boardOf({ picks: [first, ...others] });

/** The page with these names registered, and the list of pick 1 open. */
async function correcting(names: string[], board = picked("Pelle", "Zico")) {
  register(...names);
  const view = drawLive(board);
  await press(`Corrigir ${board!.picks[0]}`);
  return view;
}

describe("correction-from-list criterion 4: register the right one", () => {
  const added1 = () => {
    register("Gal Costa");
    return added;
  };

  it("registers with one press and confirms, leaving the wrong spelling in the list", async () => {
    namesAction.mockImplementation(async () => added1());
    await correcting(["Pelle"]);
    search("Gal Costa");
    await press(registerLabel("Gal Costa"));
    expect(sent()).toEqual([[["names", "Gal Costa"]]]);
    expect(newName()).toBe("Gal Costa");
    expect(correctAction).not.toHaveBeenCalled();
    // The name stays registered after going back.
    await press("Voltar");
    await press("Corrigir Pelle");
    search("");
    expect(listed()).toEqual(["Pelle Nome salvo", "Gal Costa"]);
  });

  it("offers to register another spelling of a saved name that is not registered", async () => {
    await correcting([], picked("Pele"));
    search("Pele");
    expect(offered()).toBeNull();
    search("Pelé");
    expect(offer("Pelé")).toBeDefined();
    expect(queryButton(spellingLabel("Pelé"))).toBeNull();
  });

  it("confirms the registered spelling after `repeated`", async () => {
    namesAction.mockResolvedValue(repeated("PELE"));
    await correcting([]);
    search("PELE");
    register("Pelé");
    await press(registerLabel("PELE"));
    expect(newName()).toBe("Pelé");
  });

  it("keeps the list, with the name marked, after `repeated` of exactly the saved name", async () => {
    namesAction.mockResolvedValue(repeated("PELE"));
    await correcting([], picked("Pelé"));
    search("PELE");
    register("Pelé");
    await press(registerLabel("PELE"));
    expect(confirmation()).toBeNull();
    expect(listed()).toEqual(["Pelé Nome salvo"]);
    expect(focused()).toBe(correctionField());
    expect(correctionField().readOnly).toBe(false);
  });

  it("keeps the list, with the name marked, after `repeated` of a name another pick took", async () => {
    const answer = held();
    const view = await correcting([]);
    search("PELE");
    register("Pelé");
    await press(registerLabel("PELE"));
    view.page(picked("Pelle", "Pelé"));
    await answer.answer(repeated("PELE"));
    expect(confirmation()).toBeNull();
    expect(listed()).toEqual(["Pelé Já escolhido"]);
    expect(focused()).toBe(correctionField());
  });

  it("shows the failure of the names when they cannot be read after `repeated`", async () => {
    namesAction.mockResolvedValue(repeated("Gal"));
    await correcting([]);
    search("Gal");
    const asked = holdNames();
    await press(registerLabel("Gal"));
    await asked[0].respond(503, { error: "UNAVAILABLE" });
    expect(alert()).toBe("Não foi possível carregar os nomes.");
    expect(confirmation()).toBeNull();
  });

  it("says a registration failed by its button, keeping the list", async () => {
    namesAction.mockResolvedValue({ problem: "failed" });
    await correcting([]);
    search("Gal");
    await press(registerLabel("Gal"));
    expect(alert()).toBe(FAILED);
    expect(list()).not.toBeNull();
    expect(confirmation()).toBeNull();
  });

  it.each([
    ["Voltar", () => press("Voltar")],
    ["Escape", escape],
  ])("opens nothing for an answer that arrives after %s", async (_, leave) => {
    const answer = held();
    await correcting([]);
    search("Gal");
    await press(registerLabel("Gal"));
    await leave();
    await answer.answer(added);
    expect(dialog()).toBeNull();
    expect(correctAction).not.toHaveBeenCalled();
  });

  /** Caio is on turn 8, so both lists can be opened. */
  const onTurn = () => picked("Pelle", "a", "b", "c", "d", "e", "f");
  const unavailable = () =>
    offer("Gal").getAttribute("aria-disabled") === "true";

  it.each([
    [
      "a correction",
      "the list of a pick",
      "Corrigir Pelle",
      "Escolher um nome",
    ],
    [
      "a pick",
      "the list of a correction",
      "Escolher um nome",
      "Corrigir Pelle",
    ],
  ])(
    "holds a registration sent from %s in %s, for 10 seconds",
    async (_, __, first, second) => {
      held();
      drawLive(onTurn());
      await press(first);
      search("Gal");
      await press(registerLabel("Gal"));
      await press("Voltar");
      await press(second);
      search("Gal");
      expect(unavailable()).toBe(true);
      await press(registerLabel("Gal"));
      expect(namesAction).toHaveBeenCalledOnce();
      await tick(9999);
      expect(unavailable()).toBe(true);
      await tick(1);
      expect(unavailable()).toBe(false);
    },
  );

  it("takes no name and no spelling while a registration holds the list", async () => {
    held();
    await correcting(["Pele", "Nara"], picked("Pele"));
    search("Gal");
    await press(registerLabel("Gal"));
    await press("Voltar");
    await press("Corrigir Pele");
    search("Pelé");
    await press(spellingLabel("Pelé"));
    search("");
    await press("Nara");
    expect(confirmation()).toBeNull();
    expect(list()).not.toBeNull();
    expect(pickAction).not.toHaveBeenCalled();
  });

  it("opens nothing of a pick's registration on the list of a correction", async () => {
    const answer = held();
    drawLive(onTurn());
    await openList();
    search("Gal");
    await press(registerLabel("Gal"));
    await press("Voltar");
    await press("Corrigir Pelle");
    await answer.answer(added);
    expect(confirmation()).toBeNull();
    expect(list()).not.toBeNull();
    expect(dialog()).not.toBeNull();
  });
});
