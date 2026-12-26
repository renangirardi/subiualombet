import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { overOf } from "@/testing/captainRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { DeathLists } from "./DeathLists";
import { useDeaths, type DeathActions } from "./useDeaths";

setUpFakeDialog();

const actions: DeathActions = {
  record: async () => ({ problem: null }),
  remove: async () => ({ problem: null }),
  open: true,
};

function Lists() {
  const deaths = useDeaths(actions);
  return <DeathLists view={overOf()} actions={actions} deaths={deaths} />;
}

describe("DeathLists", () => {
  it("opens the dialog with the names in four groups", () => {
    render(<Lists />);
    fireEvent.click(screen.getByRole("button", { name: "Registrar morte" }));
    expect(screen.getAllByRole("group", { hidden: true })).toHaveLength(4);
  });

  it("names a friend with no name as the lists do", () => {
    function Nameless() {
      const deaths = useDeaths(actions);
      const view = overOf({ names: ["", "Ana", "Duda", "Bia"] });
      return <DeathLists view={view} actions={actions} deaths={deaths} />;
    }
    render(<Nameless />);
    fireEvent.click(screen.getByRole("button", { name: "Registrar morte" }));
    const [first] = screen.getAllByRole("group", { hidden: true });
    expect(first.getAttribute("label")).toBe(
      screen.getAllByRole("heading", { level: 3 })[0].textContent,
    );
    expect(first.getAttribute("label")).not.toBe("");
  });
});
