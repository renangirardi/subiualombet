// docs/features/pick-from-list.md, "How the names arrive". What the list shows
// of it is in components/draft/pickArrival.test.tsx.
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { forgetNames, holdNames } from "@/testing/pickList.harness";
import { useRegisteredNames } from "./useRegisteredNames";

beforeEach(() => {
  forgetNames();
  vi.stubGlobal("fetch", vi.fn());
  return () => vi.unstubAllGlobals();
});

function draw() {
  const asked = holdNames();
  const { result, unmount } = renderHook(useRegisteredNames);
  const ask = () => {
    let answer!: ReturnType<typeof result.current.ask>;
    act(() => void (answer = result.current.ask()));
    return answer;
  };
  return { asked, result, ask, unmount };
}

const indexed = [{ name: "Pelé", normalized: "pele" }];

describe("useRegisteredNames", () => {
  it("gives each name with its form for comparing", async () => {
    const { asked, result } = draw();
    expect(result.current.state).toEqual({ kind: "loading" });
    await asked[0].answer("Pelé");
    expect(result.current.state).toEqual({ kind: "ready", names: indexed });
  });

  it("keeps what is shown while it asks again, and returns the names", async () => {
    const { asked, result, ask } = draw();
    await asked[0].answer();
    const again = ask();
    expect(result.current.state).toEqual({ kind: "ready", names: [] });
    await asked[1].answer("Pelé");
    expect(await again).toEqual(indexed);
    expect(result.current.state).toEqual({ kind: "ready", names: indexed });
  });

  it("returns null and says it failed when the names do not come", async () => {
    const { asked, result, ask } = draw();
    const again = ask();
    await asked[1].lose();
    expect(await again).toBeNull();
    expect(result.current.state).toEqual({ kind: "failed" });
  });

  it("abandons an asking that a newer one replaces", async () => {
    const { asked, result, ask } = draw();
    ask();
    expect(asked[0].signal.aborted).toBe(true);
    await asked[0].answer("Antigo");
    expect(result.current.state).toEqual({ kind: "loading" });
  });
});
