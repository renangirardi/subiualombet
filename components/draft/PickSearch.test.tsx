// docs/features/pick-from-list.md, "Registering from the search".
import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  boardOf,
  button,
  dialog,
  drawLive,
  namesAction,
  openList,
  press,
  search,
  setUpFakeRoute,
} from "@/testing/liveDraft.harness";
import { register } from "@/testing/pickList.harness";

setUpFakeDialog();
setUpFakeRoute();

const added = {
  problem: null as null,
  added: 1,
  repeated: [] as string[],
  invalid: [] as string[],
};
const sent = () => namesAction.mock.calls[0][0].get("names");

async function searching(text: string) {
  drawLive(boardOf());
  await openList();
  search(text);
}

describe("pick-from-list: registering from the search", () => {
  it("registers the cleaned text and asks about it", async () => {
    namesAction.mockResolvedValue({ ...added });
    await searching("  Gal   Costa ");
    await press("Cadastrar e escolher “Gal Costa”");
    expect(sent()).toBe("Gal Costa");
    expect(dialog()!.textContent).toContain("Gal Costa");
    expect(button("Confirmar escolha")).toBeDefined();
  });

  it.each([
    ["no name is found", "Gal Nunes", false],
    ["names are found", "Gal", true],
  ])("places the button when %s", async (_, text, afterNames) => {
    register("Gal Costa");
    await searching(text);
    const offer = button(`Cadastrar e escolher “${text}”`);
    const names = dialog()!.querySelector("ul")!;
    const order = names.compareDocumentPosition(offer);
    expect(!!(order & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(afterNames);
  });

  it("asks with the spelling someone else registered meanwhile", async () => {
    namesAction.mockImplementation(async () => {
      register("Pelé");
      return { problem: null, added: 0, repeated: ["PELE"], invalid: [] };
    });
    await searching("PELE");
    await press("Cadastrar e escolher “PELE”");
    expect(dialog()!.textContent).toContain("Pelé");
    expect(button("Confirmar escolha")).toBeDefined();
  });

  it("opens nothing when the answer comes after the list closed", async () => {
    let answer!: () => void;
    namesAction.mockReturnValue(
      new Promise((resolve) => (answer = () => resolve({ ...added }))),
    );
    await searching("Gal");
    await press("Cadastrar e escolher “Gal”");
    await press("Voltar");
    await act(async () => answer());
    expect(dialog()).toBeNull();
  });
});
