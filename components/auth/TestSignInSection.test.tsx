import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { messages } from "@/lib/messages/messages";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { TestSignInSection } from "./TestSignInSection";

const { heading, note, button } = messages.testSignIn;
const choices = ["Ana", "Bia"].map((name) => ({
  value: name,
  label: button(name),
}));

describe("TestSignInSection", () => {
  it("sends the value of the pressed button to the action", async () => {
    const signInAction = vi.fn<(data: FormData) => Promise<void>>(
      async () => {},
    );
    const { container } = render(
      <TestSignInSection
        heading={heading}
        note={note}
        problem={null}
        choices={choices}
        signInAction={signInAction}
      />,
    );
    await expectNoA11yViolations(container);
    fireEvent.click(screen.getByRole("button", { name: button("Bia") }));
    await waitFor(() => expect(signInAction).toHaveBeenCalledOnce());
    expect(signInAction.mock.calls[0][0].get("friend")).toBe("Bia");
  });
});
