import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { DeathDialog, useDeathDialog } from "./DeathDialog";

setUpFakeDialog();

function Drawn({ held, onBack }: { held: boolean; onBack: () => void }) {
  const { dialog, first } = useDeathDialog<HTMLButtonElement>(false);
  return (
    <DeathDialog dialog={dialog} title="Título" held={held} onBack={onBack}>
      <button ref={first} type="button">
        Dentro
      </button>
    </DeathDialog>
  );
}

const escape = () =>
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );

describe("DeathDialog", () => {
  it("is named by its title and described by the reminder", () => {
    render(<Drawn held={false} onBack={() => {}} />);
    const box = screen.getByRole("dialog", { name: "Título" });
    const described = box.getAttribute("aria-describedby")!;
    expect(document.getElementById(described)!.textContent).toContain(
      "O registro vale para os quatro, e dá para desfazer.",
    );
  });

  it.each([
    ["goes back", false, 1],
    ["stays while held", true, 0],
  ])("on Escape %s", (_, held, times) => {
    const onBack = vi.fn();
    render(<Drawn held={held} onBack={onBack} />);
    escape();
    expect(onBack).toHaveBeenCalledTimes(times);
  });
});
