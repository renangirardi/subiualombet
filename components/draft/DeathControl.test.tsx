import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DeathControl } from "./DeathControl";

describe("DeathControl", () => {
  it("asks to record a death", () => {
    const onRecord = vi.fn();
    render(
      <DeathControl
        year={2027}
        open
        anyoneLeft
        pending={false}
        notice={null}
        nameOf={() => ""}
        onRecord={onRecord}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Registrar morte" }));
    expect(onRecord).toHaveBeenCalledOnce();
  });

  const draw = (over: Partial<Parameters<typeof DeathControl>[0]>) =>
    render(
      <DeathControl
        year={2027}
        open
        anyoneLeft
        pending={false}
        notice={null}
        nameOf={() => "Famoso 1"}
        onRecord={() => {}}
        {...over}
      />,
    );

  it.each([
    ["before the year", { open: false }],
    ["with no one left", { anyoneLeft: false }],
  ])("has no button %s", (_, over) => {
    draw(over);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("says nothing of an undo's problem, which goes by the name", () => {
    draw({
      notice: {
        action: "undo",
        problem: "changed",
        year: 2027,
        startedAt: "2027-01-05T12:00:00.000Z",
        number: 1,
        date: "2027-07-28",
      },
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");
  });
});
