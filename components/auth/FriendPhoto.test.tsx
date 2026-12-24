import { fireEvent, render } from "@testing-library/react";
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
});
