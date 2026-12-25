// "Picks deleted by hand" of docs/features/live-draft-room.md: a correction of a
// pick that left closes for good, with no message, and focus goes as "Focus" says.
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  TEXTS,
  announcer,
  answerNow,
  boardOf,
  button,
  correctAction,
  dialog,
  drawLive,
  focused,
  holdAction,
  listen,
  openCorrection,
  press,
  queryButton,
  tick,
  turnLine,
  turnTab,
  update,
  setUpFakeRoute,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

/** Caio's board, with his pick 1 under this name. */
const named = (name: string) => boardOf({ picks: [name] });
const deleted = boardOf();
const link = () => screen.getByRole("link", { name: "Voltar ao início" });

/** A correction of pick 1 on its way, to be answered by the test. */
async function sending() {
  const view = drawLive(named("Pele"));
  await openCorrection("Pele", "Edson");
  const answer = holdAction(correctAction);
  await press("Salvar correção");
  return { ...view, answer };
}

function expectNothingLeft() {
  expect(dialog()).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
}

const refusals = ["name_taken", "failed"] as const;

describe("live-draft-room: the answer to a correction whose pick was deleted", () => {
  it.each(refusals)(
    "shows nothing and moves no focus for `%s`, nor once the turn is saved again",
    async (problem) => {
      const { answer } = await sending();
      await update(deleted);
      expect(dialog()).toBeNull();
      expect(focused()).toBe(turnLine());
      link().focus();
      await answer(problem);
      expectNothingLeft();
      expect(focused()).toBe(link());
      await update(named("Zico"));
      expectNothingLeft();
      expect(focused()).toBe(link());
    },
  );

  it.each(refusals)(
    "shows nothing for `%s` arriving after the turn is saved again",
    async (problem) => {
      const { answer } = await sending();
      await update(deleted);
      await update(named("Zico"));
      link().focus();
      await answer(problem);
      expectNothingLeft();
      expect(focused()).toBe(link());
    },
  );

  it.each(refusals)(
    "leaves focus on nothing for `%s` after 'Voltar'",
    async (problem) => {
      const { answer } = await sending();
      await tick(10_000);
      await press("Voltar");
      (focused() as HTMLElement).blur();
      await update(deleted);
      expect(focused()).toBe(document.body);
      await answer(problem);
      expectNothingLeft();
      expect(focused()).toBe(document.body);
    },
  );

  it("says `undone` below the turn line once a new draw replaced the draft", async () => {
    const { answer } = await sending();
    await update(deleted);
    await update(boardOf({ startedAt: AGAIN }));
    expect(screen.queryByRole("alert")).toBeNull();
    await answer("undone");
    expect(dialog()).toBeNull();
    const message = screen.getByRole("alert");
    expect(message.textContent).toBe(TEXTS.undone);
    expect(turnLine()!.nextElementSibling).toBe(message);
  });

  // The page an action sends along can be the first to lack the pick.
  it.each([null, "changed", ...refusals] as const)(
    "closes and leaves no message when the page of the answer `%s` lacks the pick",
    async (problem) => {
      const { answer, page } = await sending();
      await answer(problem, () => page(deleted));
      expectNothingLeft();
      expect(focused()).toBe(turnLine());
      await update(named("Zico"));
      expectNothingLeft();
    },
  );
});

describe("live-draft-room: what is left after the pick was deleted", () => {
  it("forgets a late message, which the turn saved again does not show", async () => {
    const { answer } = await sending();
    await tick(10_000);
    await press("Voltar");
    await answer("name_taken");
    expect(screen.getByRole("alert").textContent).toBe(TEXTS.nameTaken);
    await update(deleted);
    expect(screen.queryByRole("alert")).toBeNull();
    await update(named("Zico"));
    expectNothingLeft();
  });

  it("keeps a late message whose whole draft left, for when it comes back", async () => {
    const { answer } = await sending();
    await tick(10_000);
    await press("Voltar");
    await update(null);
    await answer("name_taken");
    expect(screen.queryByRole("alert")).toBeNull();
    await update(named("Pele"));
    expect(dialog()).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe(TEXTS.nameTaken);
  });

  it.each([
    ["name_taken", TEXTS.nameTaken],
    ["failed", TEXTS.correctionFailed],
    [null, null],
  ] as const)(
    "handles the answer `%s` to a correction of the turn saved again",
    async (problem, text) => {
      const { answer } = await sending();
      await update(deleted);
      await answer("failed");
      await update(named("Zico"));
      await openCorrection("Zico", "Elis");
      const next = holdAction(correctAction);
      await press("Salvar correção");
      expect(correctAction).toHaveBeenCalledTimes(2);
      await next(problem);
      expect(screen.queryByRole("alert")?.textContent ?? null).toBe(text);
      expect(dialog() === null).toBe(problem === null);
      if (problem === null) expect(queryButton("Corrigir Zico")).not.toBeNull();
    },
  );

  it("announces the next change once", async () => {
    drawLive(named("Pele"));
    await openCorrection("Pele");
    await update(deleted);
    expect(dialog()).toBeNull();
    const heard = listen();
    await update(named("Zico"));
    await turnTab("visible");
    await answerNow(named("Zico"));
    const said = "Caio escolheu Zico. Agora é a vez de: Ana.";
    expect(heard()).toEqual([said]);
    expect(announcer().textContent).toBe(said);
    expect(button("Corrigir Zico")).not.toBeNull();
  });
});
