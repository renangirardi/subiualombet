// docs/features/pick-from-list.md, "Registering from the search": what the text
// shows, and where.
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { dialog, press, setUpFakeRoute } from "@/testing/liveDraft.harness";
import { register } from "@/testing/pickList.harness";
import {
  FAILED,
  HINT,
  offer,
  offered,
  alert,
  listed,
  searching,
} from "@/testing/pickRegister.harness";

setUpFakeDialog();
setUpFakeRoute();

describe("pick-from-list criterion 4: what the text shows", () => {
  it.each([
    ["empty", ""],
    ["with no letter or number", "?!"],
    ["a registered name in other letters", "  PELE "],
  ])("shows neither button nor message for a text %s", async (_, text) => {
    register("Pelé");
    await searching(text);
    expect(offered()).toBeNull();
    expect(alert()).toBeNull();
  });

  it("shows the message of draft-picks for more than 80 characters", async () => {
    await searching("a".repeat(81));
    expect(alert()).toBe("O nome pode ter no máximo 80 caracteres.");
    expect(offered()).toBeNull();
  });

  it("shows the message of name_taken for a name picked and not registered", async () => {
    await searching("GAL", ["Gal"]);
    expect(alert()).toBe(
      "Este nome já foi escolhido neste draft. Escolha outro.",
    );
    expect(offered()).toBeNull();
  });

  it("offers a text that longer names contain, with its hint", async () => {
    register("Gal Costa");
    await searching("Gal");
    const described = offer("Gal").getAttribute("aria-describedby")!;
    expect(document.getElementById(described)!.textContent).toBe(HINT);
  });
});

describe("pick-from-list criterion 4: where the button shows", () => {
  const follows = (first: Element, second: Element) =>
    !!(
      first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
    );
  const names = () => dialog()!.querySelector("ul")!;

  it("is above the names' place, with the main look, when the search finds none", async () => {
    register("Gal Costa");
    await searching("Nara");
    expect(follows(offer("Nara"), names())).toBe(true);
    expect(offer("Nara").className).toMatch(/_button_|\bbutton\b/);
    expect(offer("Nara").className).not.toMatch(/secondary/);
  });

  it("comes after the last name, scrolling with them, with the secondary look", async () => {
    register("Gal Costa", "Maria Gal");
    await searching("Gal");
    expect(follows(names(), offer("Gal"))).toBe(true);
    expect(names().parentElement!.contains(offer("Gal"))).toBe(true);
    expect(offer("Gal").className).toMatch(/secondary/);
  });

  it.each([
    ["after the names", "Gal", true],
    ["above them", "Nara", false],
  ])(
    "brings a failure's button into view only when it is %s",
    async (_, text, scrolls) => {
      register("Gal Costa");
      const scroll = vi.fn();
      Element.prototype.scrollIntoView = scroll;
      try {
        await searching(text);
        await press(`Cadastrar e escolher “${text}”`);
        expect(alert()).toBe(FAILED);
        expect(scroll.mock.contexts.at(-1)).toBe(
          scrolls ? offer(text) : undefined,
        );
      } finally {
        Reflect.deleteProperty(Element.prototype, "scrollIntoView");
      }
    },
  );

  it("keeps a message of the table above the names that are found", async () => {
    register("Gal Costa");
    await searching("Gal", ["Gal"]);
    expect(listed()).toEqual(["Gal Costa"]);
    expect(follows(screen.getByRole("alert"), names())).toBe(true);
  });
});
