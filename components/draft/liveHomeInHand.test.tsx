// docs/features/live-home.md, criterion 3: an open confirmation, the chosen
// year under updates. `liveHomeFocus.test.tsx` has focus and scroll.
import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DraftState } from "@/lib/draft/draftState";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  DRAWN,
  MISSING,
  PICKED,
  READY,
  START_2027,
  UNDO_2027,
  drawHome,
  home,
  homeUpdate,
  orderOf,
  ready,
  setUpLiveHome,
  startAction,
  undoAction,
} from "@/testing/liveHome.harness";
import {
  AGAIN,
  STARTED,
  button,
  dialog,
  focused,
  press,
  tick,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpLiveHome();

const orderTitle = () =>
  screen.queryByRole("heading", { name: "Ordem do draft de 2027" });
const radio = (year: number) =>
  screen.getByRole<HTMLInputElement>("radio", { name: String(year) });
const question = () => dialog()!.textContent;

const fields = (data: FormData) => Object.fromEntries(data);
const REDRAWN = home(orderOf({ startedAt: AGAIN }));
const GONE = READY;
const MOVED = home(orderOf({ year: 2026 }), ready(2027));
/** 2028 drawn instead: 2027 is no longer on the page, nor a start for 2028. */
const OTHER_DRAWN = home(orderOf({ year: 2028 }), ready(2027));

describe("live-home criterion 3: an open confirmation of a start", () => {
  it.each<[string, DraftState]>([
    ["drawn", DRAWN],
    ["drawn with a pick", PICKED],
    ["gone, with a friend missing", MISSING],
    ["replaced by another year's", OTHER_DRAWN],
  ])(
    "stays open and unchanged when an update shows the draft %s, and sends its year",
    async (_, update) => {
      drawHome(READY);
      await press(START_2027);
      const asked = question();
      await homeUpdate(update);
      expect(question()).toBe(asked);
      expect(dialog()!.open).toBe(true);
      await press("Confirmar sorteio");
      expect(startAction).toHaveBeenCalledTimes(1);
      expect(fields(startAction.mock.calls[0][0])).toEqual({ year: "2027" });
      expect(dialog()).toBeNull();
    },
  );

  it("stays closed after later updates, once closed", async () => {
    drawHome(READY);
    await press(START_2027);
    await homeUpdate(DRAWN);
    await press("Voltar");
    expect(dialog()).toBeNull();
    await homeUpdate(READY);
    await homeUpdate(DRAWN);
    await homeUpdate(READY);
    expect(dialog()).toBeNull();
    expect(startAction).not.toHaveBeenCalled();
  });

  it("is closed by Escape like by Voltar, and does not reopen", async () => {
    drawHome(READY);
    await press(START_2027);
    await homeUpdate(DRAWN);
    dialog()!.dispatchEvent(new Event("cancel", { cancelable: true }));
    await tick(0);
    expect(dialog()).toBeNull();
    expect(focused()).toBe(orderTitle());
    await homeUpdate(READY);
    expect(dialog()).toBeNull();
  });
});

describe("live-home criterion 3: an open confirmation of an undo", () => {
  it.each<[string, DraftState]>([
    ["gone", GONE],
    ["replaced by a new draw", REDRAWN],
    ["replaced by another year's", MOVED],
    ["picked", PICKED],
  ])(
    "stays open when an update shows the draft %s, and sends the year and moment it opened with",
    async (_, update) => {
      drawHome(DRAWN);
      await press(UNDO_2027);
      const asked = question();
      await homeUpdate(update);
      expect(question()).toBe(asked);
      await press("Sim, desfazer");
      expect(undoAction).toHaveBeenCalledTimes(1);
      expect(fields(undoAction.mock.calls[0][0])).toEqual({
        year: "2027",
        startedAt: STARTED,
      });
      expect(dialog()).toBeNull();
    },
  );

  it("stays closed after later updates, once closed", async () => {
    drawHome(DRAWN);
    await press(UNDO_2027);
    await homeUpdate(GONE);
    await press("Voltar");
    await homeUpdate(DRAWN);
    await homeUpdate(REDRAWN);
    expect(dialog()).toBeNull();
    expect(undoAction).not.toHaveBeenCalled();
  });
});

describe("live-home criterion 3: the chosen year", () => {
  it("stays on 2028 when the suggested year changes and while 2028 is offered", async () => {
    drawHome(READY);
    await choose2028();
    await homeUpdate(home(null, ready(2028, 2027)));
    expect(radio(2028).checked).toBe(true);
    await homeUpdate(home(orderOf({ year: 2027 }), ready(2028)));
    expect(button("Sortear a ordem de 2028")).toBeDefined();
    await homeUpdate(READY);
    expect(radio(2028).checked).toBe(true);
  });

  it("selects the suggested year once the chosen one is no longer offered", async () => {
    drawHome(READY);
    await choose2028();
    await homeUpdate(home(orderOf({ year: 2028 }), ready(2027)));
    await homeUpdate(READY);
    expect(radio(2027).checked).toBe(true);
  });

  it("follows the suggested year for a friend who chose none", async () => {
    drawHome(READY);
    expect(radio(2027).checked).toBe(true);
    await homeUpdate(home(null, ready(2028, 2027)));
    expect(radio(2028).checked).toBe(true);
    expect(button("Sortear a ordem de 2028")).toBeDefined();
  });
});

async function choose2028() {
  await act(async () => void fireEvent.click(radio(2028)));
  expect(radio(2028).checked).toBe(true);
}
