// docs/features/live-home.md, criterion 6, "What is seen and said": one's own
// start answered while another confirmation keeps the announcements held.
import { describe, expect, it } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  DRAWN,
  START_2027,
  TEXTS,
  drawHome,
  holdStart,
  home,
  homeUpdate,
  orderOf,
  ready,
  setUpLiveHome,
} from "@/testing/liveHome.harness";
import { AGAIN, listen, press } from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpLiveHome();

describe("live-home criterion 6: one's own start answered under a question", () => {
  it("tells a redraw that follows one's own start, answered under the undo's question", async () => {
    const before = home(orderOf({ year: 2028 }), ready(2027));
    const view = drawHome(before);
    const heard = listen();
    const call = holdStart();
    await press(START_2027);
    await press("Confirmar sorteio");
    // After 10 seconds with no answer, the way back opens.
    for (let update = 0; update < 5; update += 1) await homeUpdate(before);
    await press("Voltar");
    await press("Desfazer o sorteio de 2028");
    await call.answer({ failed: false }, () => view.page(DRAWN));
    await homeUpdate(home(orderOf({ startedAt: AGAIN })));
    expect(heard()).toEqual([]);
    await press("Voltar");
    expect(heard()).toEqual([TEXTS.redrawn]);
  });
});
