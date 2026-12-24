// The look of the three views of `/`: their markup, and what their stylesheets
// declare. Layout and rendering are checked by hand (docs/accessibility.md).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { messages } from "@/lib/messages/messages";
import { cssVariables } from "@/styles/cssVariables";
import { sizing } from "@/styles/tokens";
import { cssRules } from "@/testing/cssRules";
import styles from "./authViews.module.css";
import { SignedInView } from "./SignedInView";
import { SignedOutView } from "./SignedOutView";
import { TestSignInSection } from "./TestSignInSection";
import { UnavailableView } from "./UnavailableView";

const sheets = [
  cssRules("app/globals.css"),
  cssRules("components/auth/authViews.module.css"),
];
const rules = sheets.flatMap((sheet) => [...sheet]);
const rule = (selector: string) =>
  Object.assign({}, ...sheets.map((sheet) => sheet.get(selector)));
// One entry per declaration, so that no later or longer form goes unread.
const declared = rules.flatMap(([selector, declarations]) =>
  Object.entries(declarations).map(([property, value]) => ({
    selector,
    property,
    value,
  })),
);

const action = async () => {};
const signedOut = (
  <SignedOutView
    heading={messages.appName}
    buttonLabel={messages.signIn.button}
    message={messages.signIn.notices.failed}
    signInAction={action}
  />
);
const signedIn = (photoUrl: string | null) => (
  <SignedInView
    greeting={messages.signedIn.greeting("Ana")}
    photoUrl={photoUrl}
    buttonLabel={messages.signedIn.signOut}
    signOutAction={action}
  />
);
const unavailable = (
  <UnavailableView
    heading={messages.appName}
    message={messages.signedIn.unavailable}
    buttonLabel={messages.signedIn.signOut}
    signOutAction={action}
  />
);
const withTestSignIn = (
  <SignedOutView
    heading={messages.appName}
    buttonLabel={messages.signIn.button}
    message={null}
    signInAction={action}
  >
    <TestSignInSection
      heading={messages.testSignIn.heading}
      note={messages.testSignIn.note}
      problem={null}
      choices={[{ value: "Ana", label: messages.testSignIn.button("Ana") }]}
      signInAction={action}
    />
  </SignedOutView>
);
const views = [
  ["signed out", signedOut],
  ["signed out, with the test sign-in", withTestSignIn],
  ["signed in", signedIn("https://example.com/a.png")],
  ["unavailable", unavailable],
] as const;

describe("visual-theme: colors and fonts in the stylesheets", () => {
  // The criterion 1 tables.
  const TEXT = [
    "text/background",
    "text/surface",
    "text-muted/background",
    "text-muted/surface",
    "on-primary/primary",
    "google-text/google-fill",
  ];
  const EDGES = ["border-strong", "moon"];
  // Shapes that never hold text.
  const SHAPES = [".view::before", ".view::after", ".photo"];
  const token = (value = "") => /var\(--color-([a-z-]+)\)/.exec(value)?.[1];
  // Every property that can color an edge: not radius, width, style or offset.
  const EDGE =
    /^(border|outline)(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?$/;

  it("criterion 1: text is only drawn in measured pairs", () => {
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

  it("criterion 1: every color is a token, and edges use measured ones", () => {
    for (const [selector, declarations] of rules) {
      for (const property of ["color", "background", "background-color"]) {
        const value = declarations[property];
        if (value === undefined || value.startsWith("url(")) continue;
        expect(value, `${selector} ${property}`).toMatch(
          /^var\(--color-[a-z-]+\)$/,
        );
      }
    }
    for (const { selector, property, value } of declared) {
      if (!EDGE.test(property) || value.endsWith("transparent")) continue;
      // Google's own stroke, inside its own white button.
      const allowed = selector === ".googleButton" ? ["google-stroke"] : EDGES;
      const colors = value.match(/var\(--color-[a-z-]+\)/g) ?? [value];
      for (const color of colors) {
        expect(allowed, `${selector} ${property}`).toContain(token(color));
      }
    }
  });

  it("criterion 2: only h1 takes the heading font, in bold", () => {
    const fonts = declared
      .filter(({ property }) => /^font(-family)?$/.test(property))
      .map(({ selector, property, value }) => [
        `${selector} ${property}`,
        value,
      ]);
    expect(Object.fromEntries(fonts)).toEqual({
      "body font-family": "var(--font-family)",
      "h1 font-family": "var(--font-family-heading)",
      ".googleButton font-family": "var(--font-family-google)",
      // A button takes its parent's font; no heading may (it would lose its own).
      ".button font": "inherit",
    });
    expect(rule("h1")["font-weight"]).toBe("700");
    const otherWeights = declared.filter(
      ({ selector, property, value }) =>
        /\bh1\b/.test(selector) &&
        property === "font-weight" &&
        value !== "700",
    );
    expect(otherWeights).toEqual([]);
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

describe("visual-theme: the Google button", () => {
  it("criterion 3: one button, named by its text, with a hidden G before it", () => {
    render(signedOut);
    const button = screen.getByRole("button", { name: "Entrar com o Google" });
    expect(screen.getAllByRole("button")).toEqual([button]);
    const logo = button.firstElementChild!;
    expect(button.firstChild).toBe(logo);
    expect(button.children).toHaveLength(1);
    expect(logo.getAttribute("aria-hidden")).toBe("true");
    expect(logo.textContent).toBe("");
    expect(button.classList.contains(styles.googleButton)).toBe(true);
    expect(logo.classList.contains(styles.googleLogo)).toBe(true);
  });

  it("criterion 3: has Google's colors, font, text size and padding", () => {
    expect(rule(".googleButton")).toMatchObject({
      background: "var(--color-google-fill)",
      border: "var(--sizing-border) solid var(--color-google-stroke)",
      color: "var(--color-google-text)",
      "font-family": "var(--font-family-google)",
      "font-size": "var(--font-size-sm)",
      "font-weight": "500",
      "line-height": "var(--line-height-sm)",
      "padding-block": "var(--spacing-sm)",
      "padding-inline":
        "calc(var(--sizing-google-padding) - var(--sizing-border))",
      gap: "var(--sizing-google-gap)",
      "min-height": "var(--sizing-touch-target)",
    });
    expect(cssVariables()).toContain("--font-size-sm: 14px;");
    expect(cssVariables()).toContain("--line-height-sm: 20px;");
    expect(sizing).toMatchObject({
      border: 1,
      googlePadding: 12,
      googleGap: 10,
      touchTarget: 48,
    });
  });

  it("criterion 3: draws Google's G unmodified and in proportion", () => {
    // google@3x.png of github.com/google/GoogleSignIn-iOS at e4e0bb2.
    const png = readFileSync("components/auth/googleG.png");
    expect(createHash("sha256").update(png).digest("hex")).toBe(
      "a5856351a06cac000831e40cc6426d7280c6a45f2e8ce88cc5de29c4c4ad4bfc",
    );
    expect(rule(".googleLogo")).toMatchObject({
      background: 'url("./googleG.png") center / contain no-repeat',
      width: "var(--sizing-google-logo)",
      height: "var(--sizing-google-logo)",
    });
  });
});

describe("visual-theme: focus, photo and scene", () => {
  it.each(views)(
    "criterion 4: %s, each button has a moon ring with a gap",
    (_, view) => {
      render(view);
      for (const button of screen.getAllByRole("button")) {
        const name = ["button", "googleButton"].find((each) =>
          button.classList.contains(styles[each]),
        );
        expect(rule(`.${name}:focus-visible`)).toEqual({
          outline: "var(--sizing-focus-ring) solid var(--color-moon)",
          "outline-offset": "var(--sizing-focus-gap)",
        });
      }
      expect(sizing.focusRing).toBeGreaterThanOrEqual(3);
      expect(sizing.focusGap).toBeGreaterThanOrEqual(2);
    },
  );

  it("criterion 4: no rule removes an outline", () => {
    // Only the focus rings, checked above, may say anything about outlines.
    const rings = [".button:focus-visible", ".googleButton:focus-visible"];
    const others = declared.filter(
      ({ selector, property }) =>
        property.startsWith("outline") && !rings.includes(selector),
    );
    expect(others).toEqual([]);
  });

  it("criterion 5: a photo is a 64 px circle with a moon border, cropped", () => {
    const { container } = render(signedIn("https://example.com/a.png"));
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

  it("criterion 5: without a photo, nothing carries its circle", () => {
    const { container } = render(signedIn(null));
    expect(container.getElementsByClassName(styles.photo)).toHaveLength(0);
  });

  it("criterion 6: the moon and the hill are empty CSS shapes", () => {
    for (const shape of [".view::before", ".view::after"]) {
      expect(rule(shape).content, shape).toBe('""');
    }
    const files = rules.flatMap(([selector, declarations]) =>
      Object.values(declarations).some((value) => value.includes("url("))
        ? [selector]
        : [],
    );
    expect(files).toEqual([".googleLogo"]);
  });

  it("criterion 6: the moon takes room, and the hill stays behind", () => {
    // A positioned moon could lie over the text.
    expect(rule(".view::before")).not.toHaveProperty("position");
    expect(rule(".view::after")).toMatchObject({
      position: "absolute",
      "z-index": "-1",
    });
    // Without its own stacking context the hill would fall behind the page.
    expect(rule(".view").isolation).toBe("isolate");
  });

  it.each(views)("criterion 6: %s, the view carries the scene", (_, view) => {
    render(view);
    expect(screen.getByRole("main").classList.contains(styles.view)).toBe(true);
  });

  it("lets buttons grow with enlarged text", () => {
    for (const selector of [".button", ".googleButton"]) {
      expect(rule(selector), selector).not.toHaveProperty("height");
      expect(rule(selector), selector).not.toHaveProperty("max-height");
    }
  });

  it("wraps a long name that has no spaces", () => {
    expect(rule(".view")["overflow-wrap"]).toBe("anywhere");
    expect(rule(".greeting h1")["min-width"]).toBe("0");
  });

  it("keeps each button's shape in high-contrast modes", () => {
    for (const selector of [".button", ".googleButton"]) {
      expect(rule(selector).border, selector).toMatch(
        /^var\(--sizing-border\) solid /,
      );
    }
  });
});
