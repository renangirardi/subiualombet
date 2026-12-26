// docs/features/pick-from-list.md, "What happens around the open list".
import { describe, expect, it } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  TEXTS,
  alert,
  boardOf,
  dialog,
  drawLive,
  focused,
  heading,
  openList,
  pickField,
  press,
  setUpFakeRoute,
  turnLine,
  update,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

describe("pick-from-list: the open list and the draft around it", () => {
  it.each([
    [
      "the turn gets a pick",
      boardOf({ picks: ["Zico"] }),
      TEXTS.turnOver,
      () => turnLine(),
    ],
    ["the draft is undone", null, null, () => heading()],
    [
      "the draft is replaced",
      boardOf({ startedAt: AGAIN }),
      TEXTS.undone,
      () => turnLine(),
    ],
    ["another friend signs in", boardOf({ own: 2 }), null, () => turnLine()],
  ])("closes it when %s", async (_, board, message, target) => {
    drawLive(boardOf());
    await openList();
    await update(board);
    expect(dialog()).toBeNull();
    expect(alert()).toBe(message);
    expect(focused()).toBe(target());
  });

  it("goes back to the button on Voltar", async () => {
    drawLive(boardOf());
    await openList();
    await press("Voltar");
    expect(dialog()).toBeNull();
    expect(focused()).toBe(pickField());
  });
});
