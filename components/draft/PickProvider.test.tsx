// The answers of a pick (docs/features/draft-picks.md, "The request"): the
// message of each and where focus goes, on the board as the page draws it.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PickResult } from "@/lib/draft/draftState";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import {
  chooseFromList,
  openList,
  search,
  searchField,
  useFakeNames,
} from "@/testing/pickList.harness";
import { DraftBoard } from "./DraftBoard";
import { NoDraft } from "./NoDraft";
import { PickProvider } from "./PickProvider";
import { TURN_LINE_ID } from "./titleIds";

const PLAYERS = ["Caio", "Ana", "Duda", "Bia"].map((name, index) => ({
  position: index + 1,
  name,
  imageUrl: null,
  listPosition: index,
}));
const STARTED = "2027-01-05T12:00:00.000Z";

const action = vi.fn<(data: FormData) => Promise<PickResult>>();

const button = (name: string) => screen.getByRole("button", { name });
const choose = () => button("Escolher um nome");
const turnLine = () => document.getElementById(TURN_LINE_ID);
const focused = () => document.activeElement;

/** The board of turn 1, which is Caio's, seen by him or by another friend. */
const board = (onTurn: boolean, picks: string[] = [], startedAt = STARTED) => (
  <DraftBoard
    year={2027}
    startedAt={startedAt}
    players={PLAYERS}
    picks={picks}
    onTurn={onTurn}
  />
);

function draw(answer: () => Promise<PickResult>) {
  action.mockReset().mockImplementation(answer);
  const page = (content: React.ReactNode) => (
    <PickProvider action={action} addNames={vi.fn()}>
      {content}
    </PickProvider>
  );
  const view = render(page(board(true)));
  const show = (content: React.ReactNode) => view.rerender(page(content));
  return { ...view, show };
}

/** Chooses a name and confirms; `meanwhile` is the page the answer brings. */
async function pick(meanwhile = () => {}) {
  await chooseFromList("Pelé");
  await act(async () => {
    fireEvent.click(button("Confirmar escolha"));
    meanwhile();
  });
}

/** The search text, read by opening the list. */
async function searchKept() {
  await openList();
  return searchField().value;
}

const answers = (problem: PickResult["problem"]) => () =>
  Promise.resolve({ problem });

describe("draft-picks: what follows a pick", () => {
  useFakeDialog();
  useFakeNames();

  it("moves focus to the turn line after a saved pick, with no message", async () => {
    const { show } = draw(answers(null));
    await pick(() => show(board(false, ["Pelé"])));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(focused()).toBe(turnLine());
  });

  it("keeps the text of a name already taken, with focus on the button", async () => {
    const { container } = draw(answers("name_taken"));
    await pick();
    expect(screen.getByRole("alert").textContent).toBe(
      "Este nome já foi escolhido neste draft. Escolha outro.",
    );
    expect(screen.getByRole("alert").nextElementSibling).toBe(choose());
    expect(focused()).toBe(choose());
    await expectNoA11yViolations(container);
    expect(await searchKept()).toBe("Pelé");
  });

  it.each([
    ["is refused", answers("failed")],
    ["never reaches the server", () => Promise.reject(new Error("offline"))],
  ])("says so when the pick %s, with focus on the button", async (_, send) => {
    draw(send);
    await pick();
    expect(screen.getByRole("alert").textContent).toBe(
      "Não foi possível salvar a escolha. Tente novamente.",
    );
    expect(focused()).toBe(choose());
    expect(await searchKept()).toBe("Pelé");
  });

  it("tells of a name not registered right before the button, which takes focus", async () => {
    const { container } = draw(answers("not_registered"));
    await pick();
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe(
      "Este nome não está na lista. Escolha outro ou cadastre este.",
    );
    expect(alert.nextElementSibling).toBe(choose());
    expect(focused()).toBe(choose());
    await expectNoA11yViolations(container);
    expect(await searchKept()).toBe("Pelé");
  });

  it("tells of a turn already used below the turn line, which takes focus", async () => {
    const { show } = draw(answers("turn_over"));
    await pick(() => show(board(false, ["Elis"])));
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe(
      "Essa vez já tinha um nome salvo. O draft abaixo está atualizado.",
    );
    expect(alert.previousElementSibling).toBe(turnLine());
    expect(focused()).toBe(turnLine());
  });

  it("moves focus to the heading when the draft is gone, with no message", async () => {
    const { show } = draw(answers("undone"));
    await pick(() => show(<NoDraft year={2027} />));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(focused()).toBe(screen.getByRole("heading", { level: 1 }));
  });
});

const NEWER_DRAFT =
  "O draft que você viu foi desfeito. Este é de um novo sorteio.";
const AGAIN = "2027-01-05T12:05:00.000Z";

describe("draft-picks: a newer draft, the next turn and a late answer", () => {
  useFakeDialog();
  useFakeNames();

  it("tells of a newer draft below the turn line, for who is not on turn in it", async () => {
    const { show, container } = draw(answers("undone"));
    await pick(() => show(board(false, [], AGAIN)));
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe(NEWER_DRAFT);
    expect(alert.previousElementSibling).toBe(turnLine());
    expect(focused()).toBe(turnLine());
    await expectNoA11yViolations(container);
  });

  it("tells of a newer draft before the button, with an empty search, for who is on turn in it", async () => {
    const { show, container } = draw(answers("undone"));
    await pick(() => show(board(true, [], AGAIN)));
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe(NEWER_DRAFT);
    expect(alert.nextElementSibling).toBe(choose());
    expect(focused()).toBe(turnLine());
    await expectNoA11yViolations(container);
    expect(await searchKept()).toBe("");
  });

  it("gives an empty search to a friend who also has the next turn", async () => {
    const { show } = draw(answers(null));
    show(board(true, ["A", "B", "C"]));
    await pick(() => show(board(true, ["A", "B", "C", "Pelé"])));
    expect(screen.getByText("É a sua vez!")).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(focused()).toBe(turnLine());
    expect(await searchKept()).toBe("");
  });

  it("empties the search for another turn, typed but not sent", async () => {
    const { show } = draw(answers(null));
    await openList();
    search("Gal");
    fireEvent.click(button("Voltar"));
    show(board(true, ["A", "B", "C", "D"]));
    expect(await searchKept()).toBe("");
  });

  it.each(["name_taken", "failed"] as const)(
    "drops the %s message when the button is pressed again",
    async (problem) => {
      draw(answers(problem));
      await pick();
      expect(screen.getByRole("alert")).toBeDefined();
      await openList();
      fireEvent.click(button("Voltar"));
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );

  it.each(["failed", "turn_over"] as const)(
    "has no accessibility violation with the %s message",
    async (problem) => {
      const { container, show } = draw(answers(problem));
      await pick(() => {
        if (problem === "turn_over") show(board(false, ["Elis"]));
      });
      expect(screen.getByRole("alert")).toBeDefined();
      await expectNoA11yViolations(container);
    },
  );

  it("moves a lost focus to the turn line when the answer arrives after Voltar", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      let answer!: (result: PickResult) => void;
      const { show } = draw(() => new Promise((resolve) => (answer = resolve)));
      await pick();
      await act(async () => vi.advanceTimersByTime(10_000));
      fireEvent.click(button("Voltar"));
      // The focused button goes with its turn, as the saved pick arrives.
      await act(async () => {
        show(board(false, ["Pelé"]));
        answer({ problem: null });
      });
      expect(focused()).toBe(turnLine());
    } finally {
      vi.useRealTimers();
    }
  });
});
