// The look of a friend's picture: its markup, and what its stylesheet declares.
// Layout and rendering are checked by hand (docs/accessibility.md).
import { act, fireEvent, render } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cssVariables } from "@/styles/cssVariables";
import { sizing } from "@/styles/tokens";
import { cssRules, EDGE } from "@/testing/cssRules";
import { FriendAvatar } from "./FriendAvatar";
import styles from "./FriendAvatar.module.css";

const sheet = cssRules("components/art/FriendAvatar.module.css");
const rules = [...sheet];
const rule = (selector: string) => ({ ...sheet.get(selector) });
const avatar = (photoUrl: string | null) => (
  <FriendAvatar listPosition={0} name="Ana" photoUrl={photoUrl} />
);

afterEach(() => vi.restoreAllMocks());

describe("friend-avatar: the stylesheet", () => {
  // The visual-theme tables, and the friends' fills.
  const TEXT = [
    "text/surface",
    "on-primary/primary",
    "on-primary/success",
    "on-primary/text-muted",
    "on-primary/moon",
  ];
  // Shapes that never hold text.
  const SHAPES = [".photo"];
  const token = (value = "") => /var\(--color-([a-z-]+)\)/.exec(value)?.[1];

  it("text is only drawn in measured pairs", () => {
    const used = rules.flatMap(([selector, declarations]) => {
      const fill = token(
        declarations.background ?? declarations["background-color"],
      );
      const ink = token(declarations.color);
      if (fill && !SHAPES.includes(selector)) {
        return [`${ink ?? "text"}/${fill}`];
      }
      // Without a fill of its own, text sits on the sky or on the hill.
      if (!fill && ink) return [`${ink}/background`, `${ink}/surface`];
      return [];
    });
    expect(used).toContain("on-primary/primary");
    expect(used.filter((pair) => !TEXT.includes(pair))).toEqual([]);
  });

  it("every color is a token, and edges use measured ones", () => {
    const painted = ["color", "background", "background-color", "fill"];
    for (const [selector, declarations] of rules) {
      for (const [property, value] of Object.entries(declarations)) {
        if (painted.includes(property)) {
          expect(value, `${selector} ${property}`).toMatch(
            /^var\(--color-[a-z-]+\)$/,
          );
        }
        if (EDGE.test(property)) {
          const colors = value.match(/var\(--color-[a-z-]+\)/g) ?? [value];
          for (const color of colors) {
            expect(token(color), `${selector} ${property}`).toBe("moon");
          }
        }
      }
    }
  });

  it("reads no CSS variable that nothing defines", () => {
    const published = cssVariables();
    const read = rules.flatMap(([, declarations]) =>
      Object.values(declarations).flatMap((value) =>
        [...value.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1]),
      ),
    );
    expect(read.length).toBeGreaterThan(0);
    expect(read.filter((name) => !published.includes(`${name}:`))).toEqual([]);
  });
});

describe("friend-avatar: the photo's look", () => {
  it("criterion 5: a photo is a 64 px circle with a moon border, cropped", () => {
    const { container } = render(avatar("https://example.com/a.png"));
    const photo = container.querySelector("img")!;
    expect(photo.classList.contains(styles.photo)).toBe(true);
    expect(rule(".photo")).toMatchObject({
      "flex-shrink": "0",
      width: "var(--sizing-photo)",
      height: "var(--sizing-photo)",
      border: "var(--sizing-photo-border) solid var(--color-moon)",
      "border-radius": "var(--radius-pill)",
      background: "var(--color-surface)",
      "object-fit": "cover",
    });
    expect(sizing).toMatchObject({ photo: 64, photoBorder: 3 });
  });

  it("criterion 5: without a photo, nothing carries the photo's class", () => {
    const { container } = render(avatar(null));
    expect(container.getElementsByClassName(styles.photo)).toHaveLength(0);
  });
});

describe("friend-avatar criterion 1: photo or substitute", () => {
  const SRC = "https://example.com/a.png";
  const substitutes = (container: Element) =>
    container.getElementsByClassName(styles.substitute);
  const images = (container: Element) => container.querySelectorAll("img");

  it.each([null, ""])("shows one substitute for the address %j", (address) => {
    const { container } = render(avatar(address));
    expect(substitutes(container)).toHaveLength(1);
    expect(images(container)).toHaveLength(0);
  });

  // Also the transparent and the slow photo: no initials lie under it.
  it("shows only the photo while it has not failed", () => {
    const { container } = render(avatar(SRC));
    expect(images(container)).toHaveLength(1);
    expect(substitutes(container)).toHaveLength(0);
    expect(container.textContent).toBe("");
  });

  it("shows the photo of a friend with no name", () => {
    const { container } = render(
      <FriendAvatar listPosition={0} name="" photoUrl={SRC} />,
    );
    expect(images(container)).toHaveLength(1);
    expect(container.querySelector("svg")).toBeNull();
  });

  it.each([
    ["Ana Souza", "AS", 0],
    ["", "", 1],
  ])("substitutes a failed photo of %j", (name, initials, ghosts) => {
    const { container } = render(
      <FriendAvatar listPosition={2} name={name} photoUrl={SRC} />,
    );
    fireEvent.error(images(container)[0]);
    expect(images(container)).toHaveLength(0);
    expect(substitutes(container)).toHaveLength(1);
    expect(container.textContent).toBe(initials);
    expect(container.querySelectorAll("svg")).toHaveLength(ghosts);
    const fill = ghosts ? styles.nameless : styles.textMuted;
    expect(substitutes(container)[0].classList.contains(fill)).toBe(true);
  });

  it("substitutes a photo that failed before the scripts were ready", async () => {
    const container = document.createElement("div");
    // With no script, the server's markup is the image alone.
    container.innerHTML = renderToString(avatar(SRC));
    expect(images(container)).toHaveLength(1);
    expect(substitutes(container)).toHaveLength(0);
    fireEvent.error(images(container)[0]);
    // A finished load with no width is how a browser reports the failure.
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      true,
    );
    const root = await act(async () => hydrateRoot(container, avatar(SRC)));
    expect(images(container)).toHaveLength(0);
    expect(substitutes(container)).toHaveLength(1);
    expect(container.textContent).toBe("A");
    act(() => root.unmount());
  });

  it("sends the substitute from the server when there is no photo", () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(avatar(null));
    expect(substitutes(container)).toHaveLength(1);
    expect(container.textContent).toBe("A");
  });

  it("tries a new address after one has failed", () => {
    const { container, rerender } = render(avatar(SRC));
    fireEvent.error(images(container)[0]);
    rerender(avatar("https://example.com/b.png"));
    expect(images(container)[0].getAttribute("src")).toBe(
      "https://example.com/b.png",
    );
    expect(substitutes(container)).toHaveLength(0);
  });
});
