// Criterion 6 of docs/features/scoreboard.md: the automated accessibility tests,
// on the whole page with the section drawn.
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { dead, withDeaths } from "@/testing/deathRoom.harness";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { CaptainRoom } from "./CaptainRoom";

setUpFakeDialog();

const choose = vi.fn();
const actions = { record: vi.fn(), remove: vi.fn(), open: true };

describe("scoreboard criterion 6: automated accessibility", () => {
  const chosen = [1, 2, 3, 4];
  it.each([
    ["with no death", withDeaths({ captains: chosen }), false],
    ["with a tie", withDeaths({ captains: chosen, deaths: dead(2, 3) }), false],
    ["before one's choice", withDeaths({ deaths: dead(2, 3) }), false],
    [
      "after the year",
      withDeaths({ captains: chosen, deaths: dead(2, 3) }),
      true,
    ],
  ])("passes %s", async (_, view, yearOver) => {
    render(
      <CaptainRoom
        view={view}
        action={choose}
        deaths={actions}
        yearOver={yearOver}
      />,
    );
    expect(screen.getByRole("heading", { name: "Placar" })).toBeDefined();
    await expectNoA11yViolations(document.body.firstElementChild!);
  });
});
