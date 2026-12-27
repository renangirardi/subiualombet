// The small size of a friend's picture (criterion 3 of
// docs/features/pick-announcement-look.md): its markup and its stylesheet.
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { cssVariables } from "@/styles/cssVariables";
import { sizing, typography } from "@/styles/tokens";
import { cssRules } from "@/testing/cssRules";
import { FriendAvatar } from "./FriendAvatar";
import styles from "./FriendAvatar.module.css";

const SRC = "https://example.com/a.png";
const sheet = cssRules("components/art/FriendAvatar.module.css");

type Props = { name?: string; photoUrl?: string | null; size?: "small" };

function draw({ name = "Ana", photoUrl = null, size }: Props) {
  const view = render(
    <FriendAvatar
      listPosition={1}
      name={name}
      photoUrl={photoUrl}
      size={size}
    />,
  );
  return { ...view, circle: () => view.container.firstElementChild! };
}

const CASES: [string, Props, boolean][] = [
  ["initials", {}, false],
  ["a ghost", { name: "" }, false],
  ["a photo", { photoUrl: SRC }, false],
  ["a failed photo", { photoUrl: SRC }, true],
];

describe("pick-announcement-look criterion 3: the small size", () => {
  it.each(CASES)("is taken by %s only when asked", (_, props, fails) => {
    for (const size of ["small", undefined] as const) {
      const { circle, unmount } = draw({ ...props, size });
      if (fails) fireEvent.error(circle());
      expect(circle().classList.contains(styles.small)).toBe(size === "small");
      expect(circle().getAttribute("class")).not.toContain("undefined");
      unmount();
    }
  });

  it("is 32 px with 12 px initials, from tokens", () => {
    expect(sheet.get(".small")).toStrictEqual({
      width: "var(--sizing-photo-small)",
      height: "var(--sizing-photo-small)",
      "font-size": "var(--font-size-xs)",
      "line-height": "var(--line-height-xs)",
    });
    expect(sizing.photoSmall).toBe(32);
    expect(typography.scale.xs.fontSize).toBe(12);
    expect(cssVariables()).toContain("--sizing-photo-small: 32px;");
  });

  // All three are one class each, so the later rule is the one applied.
  it.each([".photo", ".substitute"])("wins over the size of %s", (selector) => {
    const order = [...sheet.keys()];
    expect(order).toContain(selector);
    expect(order.indexOf(".small")).toBeGreaterThan(order.indexOf(selector));
  });
});
