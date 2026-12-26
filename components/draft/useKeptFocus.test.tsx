// The pick list shares the dialog of a correction, and can lose its focused
// button too (docs/features/correction-from-list.md, the exception of
// 2026-12-26). The correction's cases are in correctionFromListLive.test.tsx.
import { describe, expect, it } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  boardOf,
  button,
  drawLive,
  focused,
  openList,
  search,
  searchField,
  setUpFakeRoute,
  update,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

/** Ana is on turn after Caio's pick. */
const anaOnTurn = (first: string) => boardOf({ picks: [first], own: 2 });

describe("useKeptFocus", () => {
  it("focuses the search when a correction elsewhere removes the focused button to register", async () => {
    drawLive(anaOnTurn("Pele"));
    await openList();
    search("Gal");
    const register = button("Cadastrar e escolher “Gal”");
    register.focus();
    await update(anaOnTurn("Gal"));
    expect(register.isConnected).toBe(false);
    expect(focused()).toBe(searchField());
  });
});
