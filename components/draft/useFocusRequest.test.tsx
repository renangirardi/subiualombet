import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useFocusRequest, type FocusRequest } from "./useFocusRequest";

describe("useFocusRequest", () => {
  let target: HTMLButtonElement;
  let elsewhere: HTMLButtonElement;

  beforeEach(() => {
    target = document.body.appendChild(document.createElement("button"));
    elsewhere = document.body.appendChild(document.createElement("button"));
  });
  afterEach(() => {
    target.remove();
    elsewhere.remove();
  });

  function ask(onlyIfLost?: boolean) {
    const request: FocusRequest = { move: () => target.focus(), onlyIfLost };
    const { result } = renderHook(useFocusRequest);
    act(() => result.current(request));
  }

  it("moves focus from where it is", () => {
    elsewhere.focus();
    ask();
    expect(document.activeElement).toBe(target);
  });

  it("moves focus that was lost, when asked to move only then", () => {
    ask(true);
    expect(document.activeElement).toBe(target);
  });

  it("leaves focus where it is, when asked to move only if lost", () => {
    elsewhere.focus();
    ask(true);
    expect(document.activeElement).toBe(elsewhere);
  });
});
