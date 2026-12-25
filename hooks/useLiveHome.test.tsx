// The hook of `/` alone: what it shows, from the server's pages and from the
// route. `components/draft/LiveHome.test.tsx` has when it asks.
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DraftState } from "@/lib/draft/draftState";
import {
  DRAWN,
  PICKED,
  READY,
  answerHome,
  home,
  setUpLiveHome,
} from "@/testing/liveHome.harness";
import { last, requests, tick } from "@/testing/liveDraft.harness";
import { useLiveHome } from "./useLiveHome";

setUpLiveHome();

function follow(first: DraftState) {
  const beforeChange = vi.fn();
  const view = renderHook(
    ({ page }: { page: DraftState }) => useLiveHome(page, beforeChange),
    { initialProps: { page: { ...first } } },
  );
  const shown = () => view.result.current.state;
  const page = (next: DraftState) => view.rerender({ page: { ...next } });
  return { ...view, shown, page, beforeChange };
}

describe("useLiveHome", () => {
  it("shows an update, and announces the change before it is drawn", async () => {
    const view = follow(READY);
    await tick(2000);
    expect(last().url).toBe("/api/home");
    await answerHome(DRAWN);
    expect(view.shown()).toEqual(DRAWN);
    expect(view.beforeChange).toHaveBeenCalledTimes(1);
  });

  it("keeps the same state for an update with the same content", async () => {
    const view = follow(DRAWN);
    const before = view.shown();
    await tick(2000);
    await answerHome(structuredClone(DRAWN));
    expect(view.shown()).toBe(before);
    expect(view.beforeChange).not.toHaveBeenCalled();
  });

  it("takes a server's page, and stops when it leaves nothing to ask", async () => {
    const view = follow(DRAWN);
    view.page(PICKED);
    expect(view.shown()).toEqual(PICKED);
    await tick(60_000);
    expect(requests).toHaveLength(0);
  });

  it("starts asking when a page brings back something to ask about", async () => {
    const view = follow(PICKED);
    view.page(home(null, READY.start));
    expect(requests).toHaveLength(1);
  });

  it("keeps what it shows and waits longer after a body it cannot read", async () => {
    const view = follow(DRAWN);
    await tick(2000);
    last().respond(200, { draft: { order: "no" } });
    await tick(0);
    await tick(2000);
    last().respond(200, "<html>");
    await tick(3999);
    expect(requests).toHaveLength(2);
    expect(view.shown()).toEqual(DRAWN);
  });
});
