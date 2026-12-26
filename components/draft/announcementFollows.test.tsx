// Criterion 5 of docs/features/pick-announcement.md, and what its edge cases
// say of an open announcement.
import { describe, expect, it } from "vitest";
import {
  dialogs,
  duda,
  listenTo,
  live,
  passAnswering,
  shown,
} from "@/testing/announcement.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  AGAIN,
  ORDER,
  TEXTS,
  TWENTY,
  announcer,
  boardOf,
  button,
  dialog,
  drawLive,
  focused,
  listen,
  setUpFakeRoute,
  tick,
  update,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

const pele = { picks: ["Pelé"] };
const two = { picks: ["Pelé", "Zico"] };

/** Duda's page with the announcement of these picks open. */
async function announced(picks = ["Pelé"]) {
  drawLive(duda());
  await update(duda({ picks }));
  const open = dialog()!;
  const still = () => {
    expect(dialog()).toBe(open);
    expect(focused()).toBe(button("Continuar"));
  };
  return still;
}

describe("pick-announcement criterion 5: it follows the page", () => {
  it("adds a line and the new turn for another friend's pick", async () => {
    const still = await announced();
    const heard = listenTo(live());
    await update(duda(two));
    expect(shown()).toEqual([
      "Novas escolhas:",
      "Caio escolheu: Pelé",
      "Ana escolheu: Zico",
      "Agora é a sua vez!",
    ]);
    still();
    expect(heard()).toEqual(["Ana escolheu Zico. É a sua vez!"]);
  });

  it("changes only the turn for an own pick saved on another device", async () => {
    const still = await announced(["Pelé", "Zico"]);
    const before = shown().slice(0, -1);
    const heard = listenTo(live());
    await update(duda({ picks: ["Pelé", "Zico", "Elis"] }));
    expect(shown()).toEqual([...before, "Agora é a vez de: Bia."]);
    still();
    expect(heard()).toEqual([]);
  });

  it.each([
    ["a correction", { picks: ["Pele"] }, "Caio escolheu: Pele"],
    [
      "a friend's new name",
      { ...pele, names: ["Caio S.", ...ORDER.slice(1)] },
      "Caio S. escolheu: Pelé",
    ],
  ])("shows %s in the line, reading nothing out", async (_, after, line) => {
    const still = await announced();
    const heard = listenTo(live());
    await update(duda(after));
    expect(shown()[0]).toBe(line);
    still();
    expect(heard()).toEqual([]);
  });

  it("drops the lines of picks deleted by hand", async () => {
    const still = await announced(["Pelé", "Zico"]);
    await update(duda(pele));
    expect(shown()).toEqual(["Caio escolheu: Pelé", "Agora é a vez de: Ana."]);
    still();
  });

  it("closes with no line left, and opens again for the turn saved again", async () => {
    await announced();
    await update(duda());
    await tick(0);
    expect(dialogs()).toBe(0);
    await update(duda(pele));
    expect(shown()[0]).toBe("Caio escolheu: Pelé");
  });

  it.each([
    [
      "undone",
      null,
      "O sorteio foi desfeito. Não há ordem sorteada para 2027.",
    ],
    [
      "replaced",
      duda({ startedAt: AGAIN }),
      "Um novo sorteio de 2027 foi feito. Quem começa: Caio.",
    ],
  ])(
    "closes when the draft is %s, and `status` says so",
    async (_, b, said) => {
      await announced();
      const heard = listen();
      await update(b);
      expect(dialogs()).toBe(0);
      expect(heard()).toEqual([said]);
    },
  );

  // Edge case "Bia picks 4 and 5 in a row".
  it("adds Bia's picks 4 and 5 one line at a time to the same dialog", async () => {
    drawLive(duda({ picks: ["a", "b", "c"] }));
    await update(duda({ picks: ["a", "b", "c", "d"] }));
    const open = dialog();
    await update(duda({ picks: ["a", "b", "c", "d", "e"] }));
    expect(dialog()).toBe(open);
    expect(shown().slice(1, -1)).toEqual([
      "Bia escolheu: d",
      "Bia escolheu: e",
    ]);
  });

  // Edge case "Another friend signs in on this browser".
  it("lists for the friend who signs in on this browser, or closes", async () => {
    await announced(["Pelé", "Zico"]);
    await update(boardOf({ own: 1, ...two }));
    expect(shown()[0]).toBe("Ana escolheu: Zico");
    await update(boardOf({ own: 2, ...two }));
    expect(shown()[0]).toBe("Caio escolheu: Pelé");
    await update(boardOf({ own: 1, ...two }));
    await update(boardOf({ own: 1, picks: ["Pelé"] }));
    await tick(0);
    expect(dialogs()).toBe(0);
  });

  // Edge case "Left open and unattended".
  it.each([
    ["a player", 3, 15],
    ["someone who is not one", null, 20],
  ])("grows unattended to the lines of %s", async (_, own, n) => {
    drawLive(boardOf({ own }));
    for (const count of [1, 7, 20]) {
      await update(boardOf({ own, picks: TWENTY.slice(0, count) }));
    }
    expect(shown().slice(1, -1)).toHaveLength(n);
    expect(shown().at(-1)).toBe(
      "O draft terminou: cada um tem seus cinco nomes.",
    );
  });

  it("is still there after the 30-minute pause, with its notice behind", async () => {
    const still = await announced();
    await passAnswering(4000, duda(pele));
    await tick(31 * 60_000);
    still();
    expect(dialog()!.textContent).not.toContain(TEXTS.paused);
    expect(announcer().textContent).toBe("");
    expect(document.body.textContent).toContain(TEXTS.paused);
  });
});
