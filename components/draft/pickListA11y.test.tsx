// Criterion 6 of docs/features/pick-from-list.md: the automated accessibility
// checks, on the button with each message and on each state of the dialog.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PickResult } from "@/lib/draft/draftState";
import { messages } from "@/lib/messages/messages";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  chooseFromList,
  holdNames,
  openList,
  search,
  useFakeNames as setUpFakeNames,
} from "@/testing/pickList.harness";
import { PickButton } from "./PickButton";
import { PickProvider } from "./PickProvider";

const action = vi.fn<(data: FormData) => Promise<PickResult>>();
const button = (name: string | RegExp) => screen.getByRole("button", { name });

function draw(picks: string[] = []) {
  return render(
    <PickProvider action={action} addNames={vi.fn()}>
      <PickButton
        year={2027}
        startedAt="2027-01-05T12:00:00.000Z"
        number={1}
        picks={picks}
      />
    </PickProvider>,
  );
}

setUpFakeDialog();
setUpFakeNames();

describe("pick-from-list criterion 6: the button", () => {
  it("has no violation before any message", async () => {
    const { container } = draw();
    expect(button("Escolher um nome").getAttribute("aria-haspopup")).toBe(
      "dialog",
    );
    await expectNoA11yViolations(container);
  });

  it.each([
    "name_taken",
    "not_registered",
    "turn_over",
    "undone",
    "failed",
  ] as const)("has no violation with the message of %s", async (problem) => {
    action.mockResolvedValue({ problem });
    const { container } = draw();
    await chooseFromList("Gal");
    await act(async () => fireEvent.click(button("Confirmar escolha")));
    expect(screen.getByRole("alert").textContent).toBe(
      messages.pick.problems[problem],
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    await expectNoA11yViolations(container);
  });
});

describe("pick-from-list criterion 6: the dialog", () => {
  async function state(picks: string[] = []) {
    const asked = holdNames();
    const { container } = draw(picks);
    await openList();
    const check = () => expectNoA11yViolations(container);
    return { asked, check };
  }

  it("has no violation waiting", async () => {
    const { check } = await state();
    expect(screen.getByRole("status").textContent).toBe(
      messages.pick.list.loading,
    );
    await check();
  });

  it("has no violation failed", async () => {
    const { asked, check } = await state();
    await asked[0].lose();
    expect(button("Tentar de novo")).toBeDefined();
    await check();
  });

  it("has no violation empty", async () => {
    const { asked, check } = await state();
    await asked[0].answer();
    expect(screen.getByRole("status").textContent).toBe(
      messages.pick.list.empty,
    );
    await check();
  });

  it("has no violation with names, one of them picked", async () => {
    const { asked, check } = await state(["Pelé"]);
    await asked[0].answer("Elis Regina", "Pelé");
    expect(button("Pelé Já escolhido")).toBeDefined();
    await check();
  });

  it("has no violation with none found and the button to register above", async () => {
    const { asked, check } = await state();
    await asked[0].answer("Pelé");
    search("Gal");
    expect(screen.queryByRole("listitem")).toBeNull();
    expect(button(/^Cadastrar/)).toBeDefined();
    await check();
  });

  it("has no violation with the button to register after names found", async () => {
    const { asked, check } = await state();
    await asked[0].answer("Gal Costa");
    search("Gal");
    expect(screen.getByRole("listitem")).toBeDefined();
    expect(button(/^Cadastrar/)).toBeDefined();
    await check();
  });
});
