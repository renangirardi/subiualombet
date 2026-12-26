import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { messages } from "@/lib/messages/messages";
import { AddNames } from "./AddNames";
import type { AddNamesAction } from "./useAddNames";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const text = messages.names;

function send(typed: string, action: AddNamesAction) {
  render(<AddNames action={action} />);
  const field = screen.getByLabelText<HTMLTextAreaElement>(text.label);
  fireEvent.change(field, { target: { value: typed } });
  fireEvent.click(screen.getByRole("button", { name: text.add }));
  return field;
}

describe("AddNames", () => {
  it("refuses blank text without sending, and goes to the field", () => {
    const action = vi.fn<AddNamesAction>();
    const field = send(" \n ", action);
    expect(screen.getByRole("alert").textContent).toBe(text.problems.empty);
    expect(document.activeElement).toBe(field);
    expect(action).not.toHaveBeenCalled();
  });

  it("tells the result and leaves only the invalid lines", async () => {
    const field = send("Ana Teste\n...", async () => ({
      problem: null,
      added: 1,
      repeated: [],
      invalid: ["..."],
    }));
    await waitFor(() => expect(field.value).toBe("..."));
    expect(screen.getByRole("status").textContent).toBe(
      `${text.added(1)} ${text.invalid(1)}`,
    );
    // The focus moves in an effect, which `waitFor` does not wait for.
    await waitFor(() => expect(document.activeElement).toBe(field));
  });

  it("keeps the text when the call never arrives", async () => {
    const field = send("Ana Teste", async () => {
      throw new Error("offline");
    });
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(text.problems.failed);
    expect(field.value).toBe("Ana Teste");
  });

  it("goes to `/` when no longer signed in", async () => {
    send("Ana Teste", async () => ({ problem: "signed_out" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
  });
});
