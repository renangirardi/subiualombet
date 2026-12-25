// Criterion 2 of docs/features/captain-choice.md: one's own five names to
// choose from, or the captain once chosen.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { OwnCaptainSection } from "./OwnCaptainSection";

const NAMES = [1, 8, 9, 16, 17].map((number) => ({
  number,
  name: `Famoso ${number}`,
}));

type Props = Parameters<typeof OwnCaptainSection>[0];

function draw(over: Partial<Props> = {}) {
  const onChoose = vi.fn();
  const props = {
    own: { names: NAMES },
    message: null,
    pending: false,
    onChoose,
    ...over,
  };
  return { onChoose, ...render(<OwnCaptainSection {...props} />) };
}

const buttons = () => screen.queryAllByRole("button");

describe("captain-choice: one's own names", () => {
  it("offers each name in the order given, saying that it is final", async () => {
    const { container } = draw();
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.firstChild!.textContent)).toEqual(
      NAMES.map((each) => each.name),
    );
    for (const [index, item] of items.entries()) {
      const button = within(item).getByRole("button", {
        name: `Escolher ${NAMES[index].name} como capitão`,
      });
      expect(button.textContent).toBe("Escolher");
    }
    expect(
      screen.getByText(
        "Escolha um dos seus cinco nomes. O capitão vale 2 pontos em vez de 1.",
      ),
    ).toBeDefined();
    expect(screen.getByText("A escolha é definitiva.")).toBeDefined();
    await expectNoA11yViolations(container);
  });

  it("tells which name was pressed", () => {
    const { onChoose } = draw();
    fireEvent.click(buttons()[2]);
    expect(onChoose.mock.calls).toEqual([[NAMES[2]]]);
  });

  it("marks the buttons as unavailable, still focusable, while pending", () => {
    draw({ pending: true });
    for (const button of buttons()) {
      expect(button.getAttribute("aria-disabled")).toBe("true");
      expect(button.hasAttribute("disabled")).toBe(false);
    }
  });

  it("puts the message above the names", () => {
    draw({ message: <p role="alert">Aviso</p> });
    const alert = screen.getByRole("alert");
    expect(alert.nextElementSibling).toBe(screen.getByRole("list"));
  });
});

describe("captain-choice: one's own captain", () => {
  it("shows it on a line that can take focus, with no button or choice text", async () => {
    const { container } = draw({ own: { captain: "Pelé" } });
    const line = document.getElementById("draft-captain")!;
    expect(line.textContent).toBe("Pelé");
    expect(line.getAttribute("tabindex")).toBe("-1");
    expect(buttons()).toEqual([]);
    expect(screen.queryByText("A escolha é definitiva.")).toBeNull();
    await expectNoA11yViolations(container);
  });

  it("puts the message above it, and keeps a long name whole", () => {
    const long = "a".repeat(80);
    draw({ own: { captain: long }, message: <p role="alert">Aviso</p> });
    expect(screen.getByRole("alert").nextElementSibling!.textContent).toBe(
      long,
    );
  });
});
