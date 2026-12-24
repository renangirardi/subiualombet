// Where the illustration sits in the three views of `/`. A file of its own,
// beside authViews.test.tsx, which is at the line limit.
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { messages } from "@/lib/messages/messages";
import { cssRules } from "@/testing/cssRules";
import { SignedInView } from "./SignedInView";
import { SignedOutView } from "./SignedOutView";
import { TestSignInSection } from "./TestSignInSection";
import { UnavailableView } from "./UnavailableView";

const sheet = cssRules("components/auth/authViews.module.css");
const action = async () => {};
const signedOut = (message: string | null) => (
  <SignedOutView
    heading={messages.appName}
    buttonLabel={messages.signIn.button}
    message={message}
    signInAction={action}
  />
);
const signedIn = (photoUrl: string | null) => (
  <SignedInView
    greeting={messages.signedIn.greeting("Ana")}
    name="Ana"
    listPosition={0}
    photoUrl={photoUrl}
    buttonLabel={messages.signedIn.signOut}
    signOutAction={action}
  />
);
const views = [
  ["signed out", signedOut(null)],
  ["signed out, with a message", signedOut(messages.signIn.notices.failed)],
  [
    "signed out, with the test sign-in",
    <SignedOutView
      key="local"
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
    </SignedOutView>,
  ],
  ["signed in", signedIn("https://example.com/a.png")],
  ["signed in, with no photo", signedIn(null)],
  [
    "unavailable",
    <UnavailableView
      key="down"
      heading={messages.appName}
      message={messages.signedIn.unavailable}
      buttonLabel={messages.signedIn.signOut}
      signOutAction={action}
    />,
  ],
] as const;

describe("welcome-illustration: its place in the views", () => {
  it.each(views)(
    "criterion 1: %s, main ends with the only illustration",
    (_, view) => {
      render(view);
      const main = screen.getByRole("main");
      const drawings = main.querySelectorAll(":scope > svg");
      expect(drawings).toHaveLength(1);
      expect(main.lastElementChild).toBe(drawings[0]);
      expect(drawings[0].getAttribute("aria-hidden")).toBe("true");
    },
  );

  it("stays the same, and last, when the photo fails to load", () => {
    const { container } = render(signedIn("https://example.com/a.png"));
    const main = screen.getByRole("main");
    const before = main.lastElementChild!.outerHTML;
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(main.lastElementChild!.outerHTML).toBe(before);
    expect(screen.getByRole("heading").parentElement!.children).toHaveLength(2);
  });

  it("is pushed to the foot of the page, centered, in the flow", () => {
    // Taking room in the column, it can lie neither under nor over content. The
    // drawing's own rule, `.scene`, is pinned whole in CemeteryScene.test.tsx.
    expect(sheet.get(".view > svg")).toEqual({
      "align-self": "center",
      "margin-top": "auto",
    });
    expect(sheet.get(".view")).toMatchObject({
      "flex-direction": "column",
      "min-height": "100dvh",
    });
  });
});
