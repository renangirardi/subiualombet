import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DeathUndo } from "./DeathUndo";

describe("DeathUndo", () => {
  it("asks to undo the record of the name", () => {
    const onUndo = vi.fn();
    render(
      <DeathUndo
        number={1}
        name="Famoso 1"
        pending={false}
        notice={null}
        onUndo={onUndo}
      />,
    );
    const name = "Desfazer o registro da morte de Famoso 1";
    fireEvent.click(screen.getByRole("button", { name }));
    expect(onUndo).toHaveBeenCalledOnce();
  });

  const notice = (number: number) => ({
    action: "undo" as const,
    problem: "failed" as const,
    year: 2027,
    startedAt: "2027-01-05T12:00:00.000Z",
    number,
    date: "2027-07-28",
  });

  it.each([
    ["its own record", 1, 1],
    ["another record", 8, 0],
  ])("shows the message of %s only", (_, number, alerts) => {
    render(
      <DeathUndo
        number={1}
        name="Famoso 1"
        pending={false}
        notice={notice(number)}
        onUndo={() => {}}
      />,
    );
    expect(screen.queryAllByRole("alert")).toHaveLength(alerts);
  });
});
