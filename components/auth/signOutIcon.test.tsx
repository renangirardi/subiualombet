// The sign-out icon in the views of `/` (docs/features/icon-set.md). A file of
// its own, beside authViews.test.tsx, which is at the line limit. jsdom lays
// nothing out, so the look is checked by hand (docs/accessibility.md).
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { messages } from "@/lib/messages/messages";
import { sizing, spacing } from "@/styles/tokens";
import { cssRules } from "@/testing/cssRules";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import styles from "./authViews.module.css";
import { SignedInView } from "./SignedInView";
import { SignedOutView } from "./SignedOutView";
import { TestSignInSection } from "./TestSignInSection";
import { UnavailableView } from "./UnavailableView";

const sheet = cssRules("components/auth/authViews.module.css");
const action = async () => {};
const signedIn = (photoUrl: string | null, signOutAction = action) => (
  <SignedInView
    greeting={messages.signedIn.greeting("Ana")}
    name="Ana"
    listPosition={0}
    photoUrl={photoUrl}
    buttonLabel={messages.signedIn.signOut}
    signOutAction={signOutAction}
  />
);
const unavailable = (signOutAction = action) => (
  <UnavailableView
    heading={messages.appName}
    message={messages.signedIn.unavailable}
    buttonLabel={messages.signedIn.signOut}
    signOutAction={signOutAction}
  />
);
const views = [
  ["signed in", (fn = action) => signedIn("https://example.com/a.png", fn)],
  ["signed in with no photo", (fn = action) => signedIn(null, fn)],
  ["unavailable", unavailable],
] as const;

const names = ["Ana", "Bia"];
const signedOut = (withTestSignIn: boolean) => (
  <SignedOutView
    heading={messages.appName}
    buttonLabel={messages.signIn.button}
    message={messages.signIn.notices.failed}
    signInAction={action}
  >
    {withTestSignIn && (
      <TestSignInSection
        heading={messages.testSignIn.heading}
        note={messages.testSignIn.note}
        problem={null}
        choices={names.map((name) => ({
          value: name,
          label: messages.testSignIn.button(name),
        }))}
        signInAction={action}
      />
    )}
  </SignedOutView>
);

const signOutButton = () => screen.getByRole("button", { name: "Sair" });

describe("icon-set: the icon on Sair", () => {
  it.each(views)(
    "criterion 1: %s, Sair holds exactly one icon, then the bare text",
    (_, view) => {
      render(view());
      const button = signOutButton();
      expect(button.querySelectorAll("svg")).toHaveLength(1);
      expect(button.childNodes).toHaveLength(2);
      expect(button.firstChild?.nodeName).toBe("svg");
      expect(button.lastChild?.nodeType).toBe(Node.TEXT_NODE);
      expect(button.lastChild?.textContent).toBe("Sair");
      expect(renderToStaticMarkup(view())).toContain("</svg>Sair</button>");
    },
  );

  // A press on the text is a press on the button, which is the text's element.
  const targets = [
    ["the icon", (button: Element) => button.querySelector("svg")!],
    ["a line of the icon", (button: Element) => button.querySelector("path")!],
    ["the text", (button: Element) => button],
  ] as const;
  const presses = views.flatMap(([name, view]) =>
    targets.map(([part, target]) => [name, part, view, target] as const),
  );

  it.each(presses)(
    "criterion 1: %s, a press on %s signs out",
    async (_, __, view, target) => {
      const signOutAction = vi.fn(async () => {});
      render(view(signOutAction));
      fireEvent.click(target(signOutButton()));
      await waitFor(() => expect(signOutAction).toHaveBeenCalledOnce());
    },
  );

  it.each(views)(
    "criterion 2: %s, the button is named exactly Sair and its icon is decorative",
    async (_, view) => {
      const { container } = render(view());
      // A string name matches the whole accessible name.
      const icon = signOutButton().querySelector("svg")!;
      expect(icon.getAttribute("aria-hidden")).toBe("true");
      expect(icon.getAttribute("focusable")).toBe("false");
      expect(icon.hasAttribute("tabindex")).toBe(false);
      expect(icon.textContent).toBe("");
      expect(icon.querySelector("title")).toBeNull();
      expect(screen.queryByRole("img")).toBeNull();
      await expectNoA11yViolations(container);
    },
  );

  it.each([
    ["signed out", false],
    ["signed out with the test sign-in", true],
  ])(
    "criterion 3: %s, the only drawing is the illustration and no button has an icon",
    (_, withTestSignIn) => {
      render(signedOut(withTestSignIn));
      const main = screen.getByRole("main");
      expect([...main.querySelectorAll("svg")]).toEqual([
        main.lastElementChild,
      ]);
      const [google, ...testButtons] = screen.getAllByRole("button");
      expect([...google.childNodes].map((node) => node.nodeName)).toEqual([
        "SPAN",
        "#text",
      ]);
      expect(google.textContent).toBe(messages.signIn.button);
      expect(testButtons).toHaveLength(withTestSignIn ? names.length : 0);
      testButtons.forEach((button, index) => {
        expect(button.childNodes).toHaveLength(1);
        expect(button.firstChild?.nodeType).toBe(Node.TEXT_NODE);
        expect(button.textContent).toBe(
          messages.testSignIn.button(names[index]),
        );
      });
    },
  );

  it.each(views)(
    "criterion 5: %s, the icon takes onPrimary from its button",
    (_, view) => {
      render(view());
      expect(signOutButton().classList.contains(styles.button)).toBe(true);
      expect(sheet.get(".button")).toMatchObject({
        background: "var(--color-primary)",
        color: "var(--color-on-primary)",
      });
      const icon = signOutButton().querySelector("svg")!;
      expect(icon.getAttribute("stroke")).toBe("currentColor");
      expect(icon.hasAttribute("color")).toBe(false);
      expect(icon.hasAttribute("style")).toBe(false);
    },
  );

  // Criterion 6 is judged by hand; this pins the declarations behind it.
  it("criterion 6: Sair centers icon and text in one row, 8 px apart, in a pill at least 48 px high", () => {
    render(signedIn(null));
    expect(signOutButton().classList.contains(styles.button)).toBe(true);
    const button = sheet.get(".button")!;
    expect(button).toMatchObject({
      display: "inline-flex",
      "align-items": "center",
      "justify-content": "center",
      gap: "var(--spacing-sm)",
      "min-height": "var(--sizing-touch-target)",
      "border-radius": "var(--radius-pill)",
    });
    expect(spacing.sm).toBe(8);
    expect(sizing.touchTarget).toBe(48);
    // A row that does not wrap: the icon cannot drop to a line of its own.
    expect(button).not.toHaveProperty("flex-direction");
    expect(button).not.toHaveProperty("flex-wrap");
  });

  it.each([
    ["is missing", null],
    ["fails to load", "https://example.com/a.png"],
  ])(
    "leaves Sair as it is, and adds no icon by the name, when the photo %s",
    (_, photoUrl) => {
      const { container } = render(signedIn(photoUrl));
      const photo = container.querySelector("img");
      if (photo) fireEvent.error(photo);
      expect(container.querySelector("img")).toBeNull();
      expect(signOutButton().outerHTML).toBe(
        /<button.*<\/button>/.exec(
          renderToStaticMarkup(signedIn("https://example.com/b.png")),
        )![0],
      );
      const greeting = screen.getByRole("heading").parentElement!;
      expect(greeting.querySelectorAll("svg")).toHaveLength(0);
    },
  );
});
