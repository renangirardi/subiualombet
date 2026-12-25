// docs/features/pick-correction.md: the dialog and what it sends.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CorrectionResult } from "@/lib/draft/draftState";
import { useFakeDialog } from "@/testing/fakeDialog";
import { CorrectionDialog } from "./CorrectionDialog";
import { CorrectionProvider } from "./CorrectionProvider";
import { TurnCorrection } from "./TurnCorrection";

const STARTED = "2027-01-05T12:00:00.000Z";

describe("pick-correction: the dialog", () => {
  useFakeDialog();

  it("opens with the saved name and sends the correction", async () => {
    const action = vi.fn<(data: FormData) => Promise<CorrectionResult>>();
    action.mockResolvedValue({ problem: null });
    render(
      <CorrectionProvider action={action}>
        <TurnCorrection
          year={2027}
          startedAt={STARTED}
          number={1}
          name="Pele"
        />
        <CorrectionDialog startedAt={STARTED} picks={["Pele"]} />
      </CorrectionProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Corrigir Pele" }));
    const field = screen.getByLabelText<HTMLInputElement>("Nome corrigido");
    expect(field.value).toBe("Pele");
    expect(document.activeElement).toBe(field);

    fireEvent.change(field, { target: { value: "  Pelé " } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Salvar correção" }));
    });

    expect(Object.fromEntries(action.mock.calls[0][0].entries())).toEqual({
      year: "2027",
      startedAt: STARTED,
      number: "1",
      current: "Pele",
      name: "Pelé",
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
