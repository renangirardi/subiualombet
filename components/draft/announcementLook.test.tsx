// Criteria 1, 2 and 4 of docs/features/pick-announcement-look.md, and what its
// edge cases say of the highlight. Layout and colors as drawn are checked by
// hand (docs/accessibility.md).
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import avatar from "@/components/art/FriendAvatar.module.css";
import { duda, shown, textOf } from "@/testing/announcement.harness";
import { cssRules } from "@/testing/cssRules";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  TWENTY,
  boardOf,
  button,
  dialog,
  drawLive,
  focused,
  setUpFakeRoute,
  update,
} from "@/testing/liveDraft.harness";
import own from "./announcement.module.css";

setUpFakeDialog();
setUpFakeRoute();

const inDialog = (selector: string) => [
  ...dialog()!.querySelectorAll<HTMLElement>(selector),
];
const pictures = () => inDialog(`.${avatar.photo}, .${avatar.substitute}`);
const names = () => inDialog(`.${own.name}`);
const lines = () => inDialog("li");

/** The one picture and the one highlighted name, and the line that has both. */
function highlight() {
  expect(pictures()).toHaveLength(1);
  expect(names()).toHaveLength(1);
  const line = names()[0].closest(`.${own.highlight}`)!;
  expect(line.contains(pictures()[0])).toBe(true);
  return {
    line: textOf(line),
    initials: pictures()[0].textContent,
    name: names()[0].textContent,
  };
}

const CAIO = { line: "Caio escolheu: Pelé", initials: "C", name: "Pelé" };
const ANA = { line: "Ana escolheu: Zico", initials: "A", name: "Zico" };

describe("pick-announcement-look criterion 1: one pick", () => {
  it("shows Caio's picture and 'Pelé' in an element of its own", async () => {
    drawLive(duda());
    await update(duda({ picks: ["Pelé"] }));
    expect(highlight()).toEqual(CAIO);
    expect(pictures()[0].classList.contains(avatar.small)).toBe(true);
    // Caio's place in the list of friends gives his color.
    expect(pictures()[0].classList.contains(avatar.primary)).toBe(true);
  });

  it("moves neither picture nor name for an own pick saved elsewhere", async () => {
    const ana = { own: 2 };
    drawLive(boardOf(ana));
    await update(boardOf({ ...ana, picks: ["Pelé"] }));
    const [picture, name] = [pictures()[0], names()[0]];
    await update(boardOf({ ...ana, picks: ["Pelé", "Zico"] }));
    expect(highlight()).toEqual(CAIO);
    expect(pictures()[0]).toBe(picture);
    expect(names()[0]).toBe(name);
  });
});

describe("pick-announcement-look criterion 2: several picks", () => {
  it("gives only the last line a picture and a highlighted name", async () => {
    drawLive(duda());
    await update(duda({ picks: ["Pelé", "Zico"] }));
    expect(highlight()).toEqual(ANA);
    expect(lines()[1].contains(names()[0])).toBe(true);
    expect(lines()[0].childElementCount).toBe(0);
    expect(lines()[0].textContent).toBe("Caio escolheu: Pelé");
  });

  it("moves the highlight to a new pick and back when that one is deleted", async () => {
    drawLive(duda());
    await update(duda({ picks: ["Pelé"] }));
    const open = dialog();
    const still = () => {
      expect(dialog()).toBe(open);
      expect(focused()).toBe(button("Continuar"));
    };
    await update(duda({ picks: ["Pelé", "Zico"] }));
    expect(highlight()).toEqual(ANA);
    still();
    await update(duda({ picks: ["Pelé"] }));
    expect(highlight()).toEqual(CAIO);
    still();
  });

  // Picks 4 and 5 are both Bia's, where the draft order turns back.
  it("highlights only the later of two picks in a row by Bia", async () => {
    const before = ["a", "b", "c"];
    drawLive(duda({ picks: before }));
    await update(duda({ picks: [...before, "Pelé", "Zico"] }));
    expect(highlight()).toEqual({
      line: "Bia escolheu: Zico",
      initials: "B",
      name: "Zico",
    });
    expect(lines()[0].childElementCount).toBe(0);
  });

  it("keeps the highlight on the last of 15 lines, with the turn below", async () => {
    drawLive(duda());
    await update(duda({ picks: TWENTY }));
    expect(lines()).toHaveLength(15);
    expect(lines().at(-1)!.contains(names()[0])).toBe(true);
    expect(highlight().name).toBe("Nome 20");
    expect(shown().at(-1)).toBe(
      "O draft terminou: cada um tem seus cinco nomes.",
    );
  });
});

describe("pick-announcement-look criterion 4: same words, and usable", () => {
  it.each([
    [["Pelé"], "Caio escolheu: Pelé", "Agora é a vez de: Ana."],
    [
      ["Pelé", "Zico"],
      "Novas escolhas:",
      "Caio escolheu: Pelé Ana escolheu: Zico Agora é a sua vez!",
    ],
  ])(
    "names and describes the dialog with no initials, for %j",
    async (picks, name, description) => {
      drawLive(duda());
      await update(duda({ picks }));
      expect(
        screen.queryByRole("dialog", { name, description }),
      ).not.toBeNull();
    },
  );

  it("shows a friend with no name as before, beside a ghost", async () => {
    const unnamed = ["", "Ana", "Duda", "Bia"];
    drawLive(duda({ names: unnamed }));
    await update(duda({ names: unnamed, picks: ["Pelé"] }));
    expect(highlight()).toEqual({
      line: "Amigo sem nome escolheu: Pelé",
      initials: "",
      name: "Pelé",
    });
    expect(pictures()[0].querySelectorAll("svg")).toHaveLength(1);
  });

  it.each([1, 15])(
    "has no accessibility violation with %i lines",
    async (count) => {
      drawLive(duda());
      // Duda's own picks are not listed: 20 picks give 15 lines.
      await update(duda({ picks: TWENTY.slice(0, count === 1 ? 1 : 20) }));
      expect(names()).toHaveLength(1);
      expect(lines()).toHaveLength(count === 1 ? 0 : count);
      // axe waits on real timers.
      vi.useRealTimers();
      await expectNoA11yViolations(dialog()!);
    },
  );
});

describe("pick-announcement-look: the stylesheet", () => {
  const sheet = cssRules("components/draft/announcement.module.css");

  it("draws the picked name on its own line, 2xl and bold, in moon", () => {
    expect(sheet.get(".highlight .name")).toStrictEqual({
      display: "block",
      color: "var(--color-moon)",
      "font-size": "var(--font-size-2xl)",
      "line-height": "var(--line-height-2xl)",
      "font-weight": "700",
    });
  });

  it("writes who picked in md, in the dialog's text color", () => {
    expect(sheet.get(".highlight")).toMatchObject({
      display: "flex",
      "font-size": "var(--font-size-md)",
      "line-height": "var(--line-height-md)",
    });
    expect(sheet.get(".highlight")).not.toHaveProperty("color");
    expect(sheet.get(".highlight")).not.toHaveProperty("font-weight");
  });

  it("draws the turn quieter, in the muted color", async () => {
    drawLive(duda());
    await update(duda({ picks: ["Pelé"] }));
    expect(inDialog(`.${own.turn}`).map(textOf)).toEqual([
      "Agora é a vez de: Ana.",
    ]);
    expect(sheet.get("dialog.dialog .turn")).toMatchObject({
      color: "var(--color-text-muted)",
    });
  });
});
