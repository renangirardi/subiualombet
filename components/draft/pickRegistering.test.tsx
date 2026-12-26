// Criterion 4 of docs/features/pick-from-list.md: registering from the search
// and choosing, with each answer of the action.
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AddNamesResult } from "@/lib/names/nameSaving";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  boardOf,
  button,
  dialog,
  drawLive,
  focused,
  namesAction,
  openList,
  pickAction,
  press,
  search,
  searchField,
  update,
  setUpFakeRoute,
} from "@/testing/liveDraft.harness";
import { holdNames, register } from "@/testing/pickList.harness";
import {
  FAILED,
  added,
  repeated,
  sent,
  offer,
  offered,
  alert,
  confirmation,
  listed,
  searching,
  held,
  replace,
  watchLocation,
} from "@/testing/pickRegister.harness";

setUpFakeDialog();
setUpFakeRoute();

describe("pick-from-list criterion 4: register and choose", () => {
  it("sends the cleaned text as the one line, once, and confirms it, sending no pick", async () => {
    namesAction.mockResolvedValue(added);
    await searching("  Gal \u200b  Costa ");
    await press("Cadastrar e escolher “Gal Costa”");
    expect(sent()).toEqual([[["names", "Gal Costa"]]]);
    expect(confirmation()!.textContent).toContain("Gal Costa");
    expect(screen.getAllByRole("dialog")).toEqual([confirmation()]);
    expect(pickAction).not.toHaveBeenCalled();
  });

  // Strict Mode mounts twice: the list must stay open and take the answer.
  it("works in Strict Mode too", async () => {
    namesAction.mockResolvedValue(added);
    drawLive(boardOf(), { strict: true });
    await openList();
    search("Gal");
    await press("Cadastrar e escolher “Gal”");
    expect(confirmation()).not.toBeNull();
  });

  it("saves the registered name on confirming", async () => {
    namesAction.mockResolvedValue(added);
    await searching("Gal Costa");
    await press("Cadastrar e escolher “Gal Costa”");
    await press("Confirmar escolha");
    expect(pickAction.mock.calls[0][0].get("name")).toBe("Gal Costa");
  });

  it("keeps the name in the list after Voltar in the confirmation", async () => {
    namesAction.mockImplementation(async () => {
      register("Gal Costa");
      return added;
    });
    await searching("Gal Costa");
    await press("Cadastrar e escolher “Gal Costa”");
    await press("Voltar");
    expect(pickAction).not.toHaveBeenCalled();
    await openList();
    expect(searchField().value).toBe("Gal Costa");
    expect(listed()).toEqual(["Gal Costa"]);
    expect(offered()).toBeNull();
  });

  // Edge case: Bia registers it after Caio opened the list.
  it.each(["PELE", "pelé"])(
    "asks for the names again for %j, registered meanwhile, and confirms the spelling there is",
    async (typed) => {
      namesAction.mockImplementation(async () => repeated(typed));
      await searching(typed);
      register("Pelé");
      await press(`Cadastrar e escolher “${typed}”`);
      expect(confirmation()!.textContent).toContain("Pelé");
      await press("Confirmar escolha");
      expect(pickAction.mock.calls[0][0].get("name")).toBe("Pelé");
    },
  );

  it("keeps the list, with the name marked, when it was picked meanwhile", async () => {
    const answer = held();
    const view = await searching("PELE", ["Zico"]);
    register("Pelé");
    await press("Cadastrar e escolher “PELE”");
    // A correction takes the name while the registering is on its way.
    view.page(boardOf({ picks: ["Pelé", "a", "b", "c", "d", "e", "f"] }));
    await answer.answer(repeated("PELE"));
    expect(confirmation()).toBeNull();
    expect(listed()).toEqual(["Pelé Já escolhido"]);
    expect(offered()).toBeNull();
    expect(focused()).toBe(searchField());
    expect(searchField().readOnly).toBe(false);
  });

  it("shows the failure of the names when they cannot be read after `repeated`", async () => {
    namesAction.mockResolvedValue(repeated("Pelé"));
    await searching("Pelé");
    const asked = holdNames();
    await press("Cadastrar e escolher “Pelé”");
    await asked[0].respond(503, { error: "UNAVAILABLE" });
    expect(alert()).toBe("Não foi possível carregar os nomes.");
    expect(confirmation()).toBeNull();
    expect(searchField().readOnly).toBe(false);
    await press("Tentar de novo");
    await asked[1].answer("Pelé");
    expect(listed()).toEqual(["Pelé"]);
  });

  it.each<[string, AddNamesResult]>([
    ["`failed`", { problem: "failed" }],
    [
      "no name added nor repeated",
      { problem: null, added: 0, repeated: [], invalid: [] },
    ],
  ])(
    "tells of %s by the button, which keeps the focus, and can send again",
    async (_, result) => {
      namesAction.mockResolvedValue(result);
      await searching("Gal");
      offer("Gal").focus();
      await press("Cadastrar e escolher “Gal”");
      expect(alert()).toBe(FAILED);
      expect(screen.getByRole("alert").nextElementSibling).toBe(offer("Gal"));
      expect(focused()).toBe(offer("Gal"));
      expect(confirmation()).toBeNull();
      namesAction.mockResolvedValue(added);
      await press("Cadastrar e escolher “Gal”");
      expect(confirmation()).not.toBeNull();
    },
  );

  it("tells of a call that never arrives", async () => {
    namesAction.mockRejectedValue(new TypeError("Failed to fetch"));
    await searching("Gal");
    await press("Cadastrar e escolher “Gal”");
    expect(alert()).toBe(FAILED);
    expect(searchField().readOnly).toBe(false);
  });

  it("drops the failure when the text changes", async () => {
    namesAction.mockResolvedValue({ problem: "failed" });
    await searching("Gal");
    await press("Cadastrar e escolher “Gal”");
    search("Gal C");
    expect(alert()).toBeNull();
  });

  it("sends the browser to / on signed_out", async () => {
    namesAction.mockResolvedValue({ problem: "signed_out" });
    await searching("Gal");
    watchLocation();
    await press("Cadastrar e escolher “Gal”");
    expect(replace).toHaveBeenCalledExactlyOnceWith("/");
    expect(confirmation()).toBeNull();
  });
});

describe("pick-from-list criterion 4: while the name is on its way", () => {
  async function registering(...names: string[]) {
    register(...names);
    const answer = held();
    await searching("Gal");
    offer("Gal").focus();
    await press("Cadastrar e escolher “Gal”");
    return answer;
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends nothing on a second press, and keeps the focus on the button", async () => {
    await registering();
    await press("Cadastrar e escolher “Gal”");
    expect(namesAction).toHaveBeenCalledOnce();
    expect(offer("Gal").getAttribute("aria-disabled")).toBe("true");
    expect(offer("Gal").hasAttribute("disabled")).toBe(false);
    expect(focused()).toBe(offer("Gal"));
  });

  it("holds the text read-only and chooses no other name", async () => {
    await registering("Gal Costa");
    expect(searchField().readOnly).toBe(true);
    await press("Gal Costa");
    expect(confirmation()).toBeNull();
    expect(dialog()).not.toBeNull();
  });

  it.each([
    ["Voltar", () => fireEvent.click(button("Voltar"))],
    [
      "Escape",
      () => fireEvent(dialog()!, new Event("cancel", { cancelable: true })),
    ],
  ])("lets %s leave, and the answer then opens nothing", async (_, leave) => {
    const answer = await registering();
    await act(async () => {
      leave();
    });
    expect(dialog()).toBeNull();
    await answer.answer(added);
    expect(dialog()).toBeNull();
    expect(pickAction).not.toHaveBeenCalled();
  });

  it.each<[string, (a: ReturnType<typeof held>) => Promise<void>]>([
    ["a success", (a) => a.answer(added)],
    ["`repeated`", (a) => a.answer(repeated("Gal"))],
    ["a failure", (a) => a.answer({ problem: "failed" })],
    ["a lost call", (a) => a.lose()],
  ])(
    "takes %s after closing and reopening as nothing to show",
    async (_, late) => {
      const answer = await registering();
      await press("Voltar");
      await openList();
      await late(answer);
      expect(confirmation()).toBeNull();
      expect(alert()).toBeNull();
      expect(searchField().readOnly).toBe(false);
    },
  );

  it("closes the list when the turn gets a pick meanwhile, and shows nothing of the answer", async () => {
    const answer = await registering();
    await update(boardOf({ picks: ["Zico"] }));
    expect(dialog()).toBeNull();
    await answer.answer(added);
    expect(dialog()).toBeNull();
    expect(alert()).toBe(
      "Essa vez já tinha um nome salvo. O draft abaixo está atualizado.",
    );
  });

  it("lets the board's next update through once answered", async () => {
    const answer = await registering();
    await answer.answer({ problem: "failed" });
    await update(boardOf({ picks: ["Zico"] }));
    expect(dialog()).toBeNull();
  });
});
