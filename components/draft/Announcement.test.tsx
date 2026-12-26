// The announcement's dialog by itself (docs/features/pick-announcement.md).
import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode, useRef, type ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import type { ToldPick } from "@/lib/draft/announcement";
import { dialogs, live, shown } from "@/testing/announcement.harness";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  TWENTY,
  boardOf,
  button,
  dialog,
  focused,
} from "@/testing/liveDraft.harness";
import { Announcement } from "./Announcement";

setUpFakeDialog();

const PELE: ToldPick = { number: 1, friend: "Caio", name: "Pelé" };
const ZICO: ToldPick = { number: 2, friend: "Ana", name: "Zico" };
const two = boardOf({ own: 3, picks: ["Pelé", "Zico"] });

type PageProps = Omit<ComponentProps<typeof Announcement>, "outlives">;

/** The dialog, beside an element that stays when it goes. */
function Page(props: PageProps) {
  const stays = useRef<HTMLParagraphElement>(null);
  return (
    <>
      <p ref={stays} />
      <Announcement {...props} outlives={stays} />
    </>
  );
}

function draw(picks = [PELE], board = two, onClose = vi.fn()) {
  const view = render(
    <StrictMode>
      <Page board={board} picks={picks} onClose={onClose} />
    </StrictMode>,
  );
  return { ...view, onClose };
}

const closeEvents = () => act(() => new Promise((done) => setTimeout(done)));

const described = (attribute: string) =>
  document.getElementById(dialog()!.getAttribute(attribute)!)!.textContent;

describe("Announcement", () => {
  it("is named by the one pick and described by the turn", () => {
    draw();
    expect(described("aria-labelledby")).toBe("Caio escolheu: Pelé");
    expect(described("aria-describedby")).toBe("Agora é a sua vez!");
  });

  it("is named 'Novas escolhas:' and lists several picks", () => {
    draw([PELE, ZICO]);
    expect(described("aria-labelledby")).toBe("Novas escolhas:");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(
      ["Caio escolheu: Pelé", "Ana escolheu: Zico"],
    );
  });

  it.each([
    [
      "someone else's turn",
      boardOf({ picks: ["a"] }),
      "Agora é a vez de: Ana.",
    ],
    ["one's own", boardOf({ own: 2, picks: ["a"] }), "Agora é a sua vez!"],
    [
      "none after pick 20",
      boardOf({ picks: TWENTY }),
      "O draft terminou: cada um tem seus cinco nomes.",
    ],
  ])("says whose turn it is: %s", (_, board, sentence) => {
    draw([PELE], board);
    expect(shown().at(-1)).toBe(sentence);
  });

  it("calls a friend with no name 'Amigo sem nome'", () => {
    draw([{ ...PELE, friend: "" }]);
    expect(shown()[0]).toBe("Amigo sem nome escolheu: Pelé");
  });

  it("shows markup in a name as text", () => {
    draw([{ ...PELE, name: "<b>x</b>" }]);
    expect(shown()[0]).toBe("Caio escolheu: <b>x</b>");
    expect(dialog()!.querySelector("b")).toBeNull();
  });

  it("opens with the focus on 'Continuar' and an empty hidden element", () => {
    draw();
    expect(focused()).toBe(button("Continuar"));
    expect(live().textContent).toBe("");
    expect(live().getAttribute("role")).toBeNull();
    expect(live().getAttribute("aria-atomic")).toBe("true");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("closes by 'Continuar'", () => {
    const { onClose } = draw();
    fireEvent.click(button("Continuar"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes by Escape, leaving the closing to the page", () => {
    const { onClose } = draw();
    const escape = new Event("cancel", { cancelable: true });
    fireEvent(dialog()!, escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stays on a press outside its button", () => {
    const { onClose } = draw();
    fireEvent.click(dialog()!);
    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("tells the page when the browser closes it", async () => {
    const { onClose } = draw();
    // The effects' first run has its own, late event.
    await closeEvents();
    dialog()!.close();
    await closeEvents();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not take the effects' second run, in Strict Mode, for a closing", async () => {
    const { onClose } = draw();
    await closeEvents();
    expect(dialogs()).toBe(1);
    expect(focused()).toBe(button("Continuar"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not count its removal by the page as a closing", async () => {
    const { onClose, unmount } = draw();
    unmount();
    await closeEvents();
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ["one line", [PELE]],
    [
      "15 lines",
      Array.from({ length: 15 }, (_, i) => ({ ...PELE, number: i + 1 })),
    ],
  ])("has no accessibility violation with %s", async (_, picks) => {
    draw(picks);
    await expectNoA11yViolations(document.body);
  });
});
