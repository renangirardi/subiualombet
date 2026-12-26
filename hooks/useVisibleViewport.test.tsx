import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useVisibleViewport } from "./useVisibleViewport";

/** A browser's `visualViewport`, as far as the hook reads it. */
function fakeViewport(height: number, offsetTop: number) {
  const view = Object.assign(new EventTarget(), { height, offsetTop });
  vi.stubGlobal("visualViewport", view);
  return view;
}

function mount(box: HTMLElement) {
  const ref = { current: box };
  return renderHook(() => useVisibleViewport(ref));
}

const read = (box: HTMLElement) =>
  ["--view-height", "--view-top"].map((name) =>
    box.style.getPropertyValue(name),
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useVisibleViewport", () => {
  it.each(["resize", "scroll"])(
    "tells the element the part that can be seen, and again at each %s",
    (event) => {
      const view = fakeViewport(600, 0);
      const box = document.createElement("div");
      mount(box);
      expect(read(box)).toEqual(["600px", "0px"]);
      Object.assign(view, { height: 320, offsetTop: 40 });
      view.dispatchEvent(new Event(event));
      expect(read(box)).toEqual(["320px", "40px"]);
    },
  );

  it("stops as it goes", () => {
    const view = fakeViewport(600, 0);
    const box = document.createElement("div");
    mount(box).unmount();
    view.height = 320;
    view.dispatchEvent(new Event("resize"));
    expect(read(box)).toEqual(["600px", "0px"]);
  });

  it("sets nothing where the browser has no visual viewport", () => {
    vi.stubGlobal("visualViewport", null);
    const box = document.createElement("div");
    mount(box);
    expect(read(box)).toEqual(["", ""]);
  });
});
