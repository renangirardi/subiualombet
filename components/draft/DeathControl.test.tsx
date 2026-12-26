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
});
