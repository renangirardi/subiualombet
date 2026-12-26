// Criterion 3 of docs/features/live-draft-room.md: the correction dialog, as the
// saved name and the draft change under it.
import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Shown } from "@/lib/draft/liveBoard";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  TEXTS,
  TWENTY,
  alert,
  boardOf,
  button,
  correctAction,
  correctionField,
  dialog,
  drawLive,
  focused,
  heading,
  holdAction,
  newName,
  onScreen,
  openCorrection,
  press,
  queryButton,
  savedName,
  tick,
  turnLine,
  update,
  setUpFakeRoute,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

/** Caio's board, with his pick 1 under this name. */
const named = (name: string, ...more: string[]) =>
  boardOf({ picks: [name, ...more] });

const save = () => press("Salvar correção");
const sent = () => Object.fromEntries(correctAction.mock.calls[0][0]);

async function correcting(typed?: string) {
  const view = drawLive(named("Pele"));
  await openCorrection("Pele", typed);
  return view;
}

/** Leaves the dialog with its call on its way, held for 10 seconds. */
async function leave() {
  await tick(10_000);
  await press("Voltar");
  expect(dialog()).toBeNull();
}

describe("live-draft-room criterion 3: each row of the correction table", () => {
  it("shows the new name under 'Nome salvo' and in an untouched field", async () => {
    await correcting();
    await update(named("Pelé"));
    expect(savedName()).toBe("Pelé");
    expect(correctionField().value).toBe("Pelé");
    expect(alert()).toBeNull();
    expect(queryButton("Salvar correção")).toBeNull();
    expect(correctAction).not.toHaveBeenCalled();
  });

  it("keeps other text, says `changed` at once, moving no focus, and sends the name shown", async () => {
    await correcting("Edson");
    const back = button("Voltar");
    back.focus();
    await update(named("Pelé"));
    expect(newName()).toBe("Edson");
    expect(savedName()).toBe("Pelé");
    expect(alert()).toBe(TEXTS.changed);
    expect(focused()).toBe(back);
    await save();
    expect(sent()).toMatchObject({ current: "Pelé", name: "Edson" });
  });

  it("says nothing when the other text, cleaned, is the new name, and saving closes unsent", async () => {
    await correcting("  Edson  ");
    await update(named("Edson"));
    expect(alert()).toBeNull();
    await save();
    expect(dialog()).toBeNull();
    expect(correctAction).not.toHaveBeenCalled();
  });

  it("removes `changed` when a later name is the one typed", async () => {
    await correcting("Edson");
    await update(named("Pelé"));
    await update(named("Edson"));
    expect(alert()).toBeNull();
  });

  it("replaces another message with `changed`", async () => {
    await correcting("Edson");
    const answer = holdAction(correctAction);
    await save();
    await answer("name_taken");
    expect(alert()).toBe(TEXTS.nameTaken);
    await update(named("Pelé"));
    expect(alert()).toBe(TEXTS.changed);
  });

  it("says nothing of a new saved name while the correction is on its way", async () => {
    await correcting("Edson");
    holdAction(correctAction);
    await save();
    await update(named("Pelé"));
    expect(savedName()).toBe("Pelé");
    expect(newName()).toBe("Edson");
    expect(alert()).toBeNull();
  });

  it.each([
    ["name_taken", () => button("Voltar")],
    ["failed", () => button("Salvar correção")],
  ] as const)(
    "says `changed` for `%s` after the name changed on the way, with that answer's focus",
    async (problem, target) => {
      await correcting("Edson");
      const answer = holdAction(correctAction);
      await save();
      await update(named("Pelé"));
      await answer(problem);
      expect(alert()).toBe(TEXTS.changed);
      expect(focused()).toBe(target());
    },
  );

  it("says `changed` too when that answer arrives after the dialog was left", async () => {
    await correcting("Edson");
    const answer = holdAction(correctAction);
    await save();
    await leave();
    await update(named("Pelé"));
    await answer("name_taken");
    expect(alert()).toBe(TEXTS.changed);
  });

  it("closes on a null answer, though the name changed on the way", async () => {
    await correcting("Edson");
    const answer = holdAction(correctAction);
    await save();
    await update(named("Pelé"));
    await answer(null);
    expect(dialog()).toBeNull();
    expect(alert()).toBeNull();
  });

  it("never sends an old spelling back from an untouched field", async () => {
    await correcting();
    await update(named("Pelé"));
    await update(named("Edson Arantes"));
    expect(correctionField().value).toBe("Edson Arantes");
    expect(correctAction).not.toHaveBeenCalled();
  });
});

describe("live-draft-room criterion 3: a lost answer to a correction", () => {
  it("is taken as saved when the screen shows the name sent", async () => {
    await correcting("Edson");
    const answer = holdAction(correctAction);
    await save();
    await update(named("Edson"));
    await answer("failed");
    expect(dialog()).toBeNull();
    expect(alert()).toBeNull();
    expect(focused()).toBe(button("Corrigir Edson"));
  });

  it("is taken so too when the call never reached the server", async () => {
    await correcting("Edson");
    let lose!: () => void;
    correctAction.mockReturnValueOnce(
      new Promise((_, reject) => {
        lose = () => reject(new TypeError("Failed to fetch"));
      }),
    );
    await save();
    await update(named("Edson"));
    await act(async () => lose());
    expect(dialog()).toBeNull();
    expect(alert()).toBeNull();
  });

  it("says `failed` when the screen still shows the old name", async () => {
    await correcting("Edson");
    const answer = holdAction(correctAction);
    await save();
    await answer("failed");
    expect(alert()).toBe(TEXTS.correctionFailed);
  });

  it("does not take `name_taken` as saved", async () => {
    await correcting("Edson");
    const answer = holdAction(correctAction);
    await save();
    await update(named("Edson"));
    await answer("name_taken");
    expect(dialog()).not.toBeNull();
    expect(alert()).toBe(TEXTS.changed);
  });
});

describe("live-draft-room criterion 3: a draft gone or replaced under the dialog", () => {
  it("closes, says `undone` with a newer draft and focuses the turn line", async () => {
    await correcting("Edson");
    await update(boardOf({ startedAt: AGAIN }));
    expect(dialog()).toBeNull();
    expect(alert()).toBe(TEXTS.undone);
    expect(focused()).toBe(turnLine());
    expect(correctAction).not.toHaveBeenCalled();
  });

  it("closes with nothing to say without a draft, focusing the heading, and a later draw says nothing", async () => {
    await correcting("Edson");
    await update(null);
    expect(dialog()).toBeNull();
    expect(alert()).toBeNull();
    expect(focused()).toBe(heading());
    await update(boardOf({ startedAt: AGAIN }));
    expect(alert()).toBeNull();
  });

  it("closes as `undone` with a correction on its way, and ignores its later answer", async () => {
    await correcting("Edson");
    const answer = holdAction(correctAction);
    await save();
    await update(boardOf({ startedAt: AGAIN }));
    expect(dialog()).toBeNull();
    expect(alert()).toBe(TEXTS.undone);
    const line = turnLine();
    await answer("failed");
    expect(dialog()).toBeNull();
    expect(alert()).toBe(TEXTS.undone);
    expect(focused()).toBe(line);
  });

  it("drops the typed text, so that the next dialog starts from the saved name", async () => {
    await correcting("Edson");
    await update(boardOf({ startedAt: AGAIN, picks: ["Zico"] }));
    await openCorrection("Zico");
    expect(correctionField().value).toBe("Zico");
    expect(alert()).toBe(null);
  });
});

describe("live-draft-room criterion 3: what stays", () => {
  it("keeps a late message below a corrected name as the turn changes", async () => {
    await correcting("Edson");
    const answer = holdAction(correctAction);
    await save();
    await leave();
    await answer("name_taken");
    expect(alert()).toBe(TEXTS.nameTaken);
    await update(named("Pele", "Zico"));
    expect(alert()).toBe(TEXTS.nameTaken);
  });

  it("keeps the dialog when another friend signs in on this browser", async () => {
    await correcting("Edson");
    await update(boardOf({ picks: ["Pele"], own: 2 }));
    expect(newName()).toBe("Edson");
    const answer = holdAction(correctAction);
    await save();
    await answer("failed");
    expect(alert()).toBe(TEXTS.correctionFailed);
  });

  it("keeps the dialog and its text through the draft's other picks and the end", async () => {
    await correcting("Edson");
    await update(boardOf({ picks: ["Pele", ...TWENTY.slice(1)] }));
    expect(newName()).toBe("Edson");
    expect(onScreen("Nome 20")).not.toBeNull();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });
});

describe("live-draft-room criterion 3: a draft that leaves and comes back", () => {
  const left = [
    ["no draft", null],
    ["another draft", boardOf({ startedAt: AGAIN })],
  ] as const;

  /** A correction open as the draft leaves; then the draft is back, and another. */
  async function correctingAgain(gone: Shown) {
    await correcting();
    await update(gone);
    expect(dialog()).toBeNull();
    await update(named("Pele"));
    await openCorrection("Pele", "Edson");
  }

  it.each(left)(
    "closes the dialog of a later correction it saves, after %s",
    async (_, gone) => {
      await correctingAgain(gone);
      await save();
      expect(correctAction).toHaveBeenCalledTimes(1);
      expect(dialog()).toBeNull();
    },
  );

  it.each(left)(
    "says why a later correction was refused, after %s",
    async (_, gone) => {
      await correctingAgain(gone);
      const answer = holdAction(correctAction);
      await save();
      await answer("name_taken");
      expect(alert()).toBe(TEXTS.nameTaken);
    },
  );
});
