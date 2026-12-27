// Criterion 6 of docs/features/pick-announcement.md: said once, and usable.
// The sizes and the screen reader are checked by hand
// (docs/accessibility.md).
import { describe, expect, it, vi } from "vitest";
import { duda, listenTo, live, shown } from "@/testing/announcement.harness";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  TEXTS,
  TWENTY,
  announcer,
  boardOf,
  dialog,
  drawLive,
  listen,
  press,
  setUpFakeRoute,
  tick,
  update,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

const pele = { picks: ["Pelé"] };
const two = { picks: ["Pelé", "Zico"] };

describe("pick-announcement criterion 6: said once, and usable", () => {
  it("leaves the pick out of `status`, before and after closing", async () => {
    drawLive(duda());
    const heard = listen();
    await update(duda(pele));
    expect(announcer().textContent).toBe("");
    await press("Continuar");
    await update(duda(pele));
    expect(heard()).toEqual([]);
  });

  it("says a pick that arrives while open once, in the dialog", async () => {
    drawLive(duda());
    const inStatus = listen();
    await update(duda(pele));
    const inDialog = listenTo(live());
    await update(duda(two));
    await update(duda(two));
    await press("Continuar");
    await update(duda(two));
    expect(inDialog()).toEqual(["Ana escolheu Zico. É a sua vez!"]);
    expect(inStatus()).toEqual([]);
  });

  it("says each of two picks that arrive one after the other", async () => {
    drawLive(boardOf({ own: 4 }));
    await update(boardOf({ own: 4, ...pele }));
    const heard = listenTo(live());
    await update(boardOf({ own: 4, ...two }));
    await update(boardOf({ own: 4, picks: ["Pelé", "Zico", "Elis"] }));
    expect(heard()).toEqual([
      "Ana escolheu Zico. Agora é a vez de: Duda.",
      "Duda escolheu Elis. É a sua vez!",
    ]);
  });

  it("says a notice that came while open once, on closing", async () => {
    drawLive(duda());
    await update(duda(pele));
    const heard = listen();
    await tick(31 * 60_000);
    expect(heard()).toEqual([]);
    await press("Continuar");
    expect(heard()).toEqual([TEXTS.paused]);
  });

  it("says once, on closing, that the connection came back", async () => {
    drawLive(duda());
    const heard = listen();
    await tick(6000);
    await update(duda(pele));
    expect(heard()).toEqual([TEXTS.disconnected]);
    await press("Continuar");
    expect(heard()).toEqual([TEXTS.disconnected, TEXTS.reconnected]);
  });

  it("says nothing on closing of a notice that came and went while open", async () => {
    drawLive(duda());
    await update(duda(pele));
    const heard = listen();
    await tick(8000);
    await update(duda(pele));
    await press("Continuar");
    expect(heard()).toEqual([]);
  });

  it("shows markup in a name as text", async () => {
    drawLive(duda());
    await update(duda({ picks: ["<b>x</b>"] }));
    expect(shown()[0]).toBe("Caio escolheu: <b>x</b>");
    expect(document.querySelector("b")).toBeNull();
  });

  it.each([
    ["one line", 1],
    ["15 lines", 20],
  ])("has no accessibility violation on the page with %s", async (_, count) => {
    const { container } = drawLive(duda());
    await update(duda({ picks: TWENTY.slice(0, count) }));
    expect(dialog()).not.toBeNull();
    // axe waits on timers of its own.
    vi.useRealTimers();
    expect(
      shown().filter((each) => each!.includes(" escolheu: ")),
    ).toHaveLength(count === 1 ? 1 : 15);
    await expectNoA11yViolations(container);
  });
});
