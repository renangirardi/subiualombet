import { act, fireEvent, render } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FriendPhoto } from "./FriendPhoto";

const SRC = "https://example.com/a.png";

afterEach(() => vi.restoreAllMocks());

describe("FriendPhoto", () => {
  it("is removed when it fails to load", () => {
    const { container } = render(<FriendPhoto src={SRC} />);
    const image = container.querySelector("img")!;
    expect(image.getAttribute("referrerpolicy")).toBe("no-referrer");
    fireEvent.error(image);
    expect(container.querySelector("img")).toBeNull();
  });

  it("is removed when it had already failed", () => {
    // A finished load with no width is how a browser reports that.
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      true,
    );
    const { container } = render(<FriendPhoto src={SRC} />);
    expect(container.querySelector("img")).toBeNull();
  });

  it("stays when it had already loaded", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      true,
    );
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
      96,
    );
    const { container } = render(<FriendPhoto src={SRC} />);
    expect(container.querySelector("img")).not.toBeNull();
  });

  it("is removed when it failed before the page's scripts were ready", async () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(<FriendPhoto src={SRC} />);
    // Server markup has the image; its failure fires before anyone listens.
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).not.toBeNull();
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      true,
    );
    const root = await act(async () =>
      hydrateRoot(container, <FriendPhoto src={SRC} />),
    );
    expect(container.querySelector("img")).toBeNull();
    act(() => root.unmount());
  });
});
