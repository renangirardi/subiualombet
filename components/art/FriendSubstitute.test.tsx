// Criteria 2 to 4 of docs/features/friend-avatar.md: what stands for a missing
// photo. Layout and rendering are checked by hand (docs/accessibility.md).
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cssRules } from "@/testing/cssRules";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import styles from "./FriendAvatar.module.css";
import { FriendSubstitute } from "./FriendSubstitute";

const sheet = cssRules("components/art/FriendAvatar.module.css");
const rule = (selector: string) => ({ ...sheet.get(selector) });
const FILLS = ["primary", "success", "textMuted", "moon"] as const;
const COLORS = ["primary", "success", "text-muted", "moon"];
const ALL = [...FILLS, "nameless"] as const;

function draw(name: string, listPosition = 0) {
  const view = render(
    <FriendSubstitute listPosition={listPosition} name={name} />,
  );
  const circle = view.container.firstElementChild!;
  const fills = ALL.filter((fill) => circle.classList.contains(styles[fill]));
  return { ...view, circle, fills };
}

afterEach(() => vi.unstubAllGlobals());

describe("friend-avatar criterion 2: what the circle shows", () => {
  it("shows the initials as its text, with no drawing", () => {
    const { circle } = draw("João da Silva");
    expect(circle.textContent).toBe("JS");
    expect(circle.children).toHaveLength(0);
  });

  it.each(["", "   ", "👻", "..."])(
    "shows a ghost and no text for the name %j",
    (name) => {
      const { circle, container } = draw(name);
      expect(container.textContent).toBe("");
      expect(circle.querySelectorAll("svg")).toHaveLength(1);
      expect(circle.getElementsByClassName(styles.ghost)).toHaveLength(1);
      // Two eyes and a mouth.
      expect(circle.getElementsByClassName(styles.face)).toHaveLength(3);
    },
  );

  it("draws the ghost in text, its face in background, on surface", () => {
    expect(rule(".ghost").fill).toBe("var(--color-text)");
    expect(rule(".face").fill).toBe("var(--color-background)");
    expect(rule(".nameless").background).toBe("var(--color-surface)");
  });

  it("writes initials in onPrimary, bold, in the inherited body font", () => {
    for (const fill of FILLS) {
      expect(rule(`.${fill}`).color, fill).toBe("var(--color-on-primary)");
    }
    expect(rule(".substitute")["font-weight"]).toBe("700");
    expect(rule(".substitute")["font-family"]).toBeUndefined();
  });
});

describe("friend-avatar criterion 3: one color each", () => {
  it.each(FILLS.map((fill, position) => [position, fill] as const))(
    "fills list position %i with %s, whatever the name",
    (position, fill) => {
      for (const name of ["Ana", "Zé Lima", "7"]) {
        const { fills, unmount } = draw(name, position);
        expect(fills, name).toEqual([fill]);
        unmount();
      }
      expect(rule(`.${fill}`).background).toBe(
        `var(--color-${COLORS[position]})`,
      );
    },
  );

  it("gives two friends with the same initials different fills", () => {
    const first = draw("Ana Souza", 0);
    const second = draw("Ana Silva", 1);
    expect(first.circle.textContent).toBe(second.circle.textContent);
    expect(first.fills).not.toEqual(second.fills);
  });

  it.each([0, 1, 2, 3])("keeps the ghost's own fill at position %i", (at) => {
    expect(draw("", at).fills).toEqual(["nameless"]);
  });
});

describe("friend-avatar criterion 4: decorative and private", () => {
  describe.each([
    ["initials", "Ana Souza"],
    ["the ghost", ""],
  ])("with %s", (_, name) => {
    it("is hidden from assistive technology, with no title or label", () => {
      const { circle, container } = draw(name);
      expect(circle.getAttribute("aria-hidden")).toBe("true");
      expect(
        container.querySelector(
          "[title], title, [aria-label], [aria-labelledby], [role], [alt]",
        ),
      ).toBeNull();
    });

    it("takes no focus", () => {
      const { container } = draw(name);
      expect(
        container.querySelector("a, button, input, select, [tabindex]"),
      ).toBeNull();
      for (const svg of container.querySelectorAll("svg")) {
        expect(svg.getAttribute("focusable")).toBe("false");
      }
    });

    it("loads no file and makes no request", () => {
      const fetch = vi.fn();
      vi.stubGlobal("fetch", fetch);
      const { container } = draw(name);
      expect(
        container.querySelector(
          "img, image, use, link, iframe, object, script, [src], [href]",
        ),
      ).toBeNull();
      expect(container.innerHTML).not.toContain("url(");
      expect(fetch).not.toHaveBeenCalled();
      for (const [selector, declarations] of sheet) {
        expect(Object.values(declarations).join(), selector).not.toContain(
          "url(",
        );
      }
    });

    it("has no accessibility violation", async () => {
      await expectNoA11yViolations(draw(name).container);
    });
  });

  it("uses no ids, so several ghosts cannot clash", () => {
    const { container } = render(
      <>
        <FriendSubstitute listPosition={0} name="" />
        <FriendSubstitute listPosition={1} name="" />
      </>,
    );
    expect(container.querySelectorAll("svg")).toHaveLength(2);
    expect(container.querySelector("[id]")).toBeNull();
  });
});

describe("friend-avatar edge cases: enlargement and narrow screens", () => {
  it("keeps the circle's size and clips larger text inside it", () => {
    expect(rule(".substitute")).toMatchObject({
      "flex-shrink": "0",
      width: "var(--sizing-photo)",
      height: "var(--sizing-photo)",
      border: "var(--sizing-photo-border) solid var(--color-moon)",
      "border-radius": "var(--radius-pill)",
      overflow: "hidden",
      "white-space": "nowrap",
    });
  });
});

describe("draft-order: someone no longer on the list", () => {
  function drawOff(name: string) {
    const { container } = render(
      <FriendSubstitute listPosition={null} name={name} />,
    );
    return container.firstElementChild!;
  }

  it("writes the initials in the neutral fill, no friend's color", () => {
    const circle = drawOff("Bia Lima");
    expect(circle.textContent).toBe("BL");
    expect(circle.classList.contains(styles.neutral)).toBe(true);
    for (const fill of FILLS) {
      expect(circle.classList.contains(styles[fill]), fill).toBe(false);
    }
    expect(rule(".neutral")).toEqual({
      background: "var(--color-surface)",
      color: "var(--color-text)",
    });
  });

  it("keeps the ghost as it is for an empty name", () => {
    const circle = drawOff("");
    expect(circle.classList.contains(styles.nameless)).toBe(true);
    expect(circle.classList.contains(styles.neutral)).toBe(false);
    expect(circle.querySelector("svg")).not.toBeNull();
  });
});
