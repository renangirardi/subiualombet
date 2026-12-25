// What the draft section of `/` shows (docs/features/draft-order.md, "Interface
// text"), inside the signed-in view. Layout is checked by hand.
import { fireEvent, render, screen, within, act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import avatar from "@/components/art/FriendAvatar.module.css";
import { SignedInView } from "@/components/auth/SignedInView";
import type { DraftState, OrderPlayer } from "@/lib/draft/draftState";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import { DraftSection } from "./DraftSection";

const player = (
  position: number,
  name: string,
  listPosition: number | null = position - 1,
  imageUrl: string | null = null,
): OrderPlayer => ({ position, name, imageUrl, listPosition });

const PLAYERS = [
  player(1, "Caio"),
  player(2, "Ana"),
  player(3, "Duda"),
  player(4, "Bia"),
];
const STARTED = "2027-01-05T12:00:00.000Z";
const order = {
  year: 2027,
  startedAt: STARTED,
  players: PLAYERS,
  hasPicks: false,
};
const waiting = (names: string[], missing: number): DraftState => ({
  order: null,
  start: { kind: "waiting", names, missing },
});
const ready: DraftState = {
  order: null,
  start: { kind: "ready", years: [2027, 2028] },
};

function draw(state: DraftState, failed = false) {
  return render(
    <SignedInView
      greeting="Olá, Ana!"
      name="Ana"
      listPosition={0}
      buttonLabel="Sair"
      signOutAction={async () => {}}
    >
      <DraftSection
        state={state}
        startAction={async () => ({ failed })}
        undoAction={async () => ({ problem: null })}
      />
    </SignedInView>,
  );
}

const headings = () =>
  screen.getAllByRole("heading").map((h) => `${h.tagName} ${h.textContent}`);

describe("draft-order: while someone is missing", () => {
  it.each([
    [1, "Falta 1 amigo."],
    [2, "Faltam 2 amigos."],
    [3, "Faltam 3 amigos."],
  ])("counts %i missing as %j", (missing, text) => {
    draw(waiting(["Ana"], missing));
    expect(screen.getByText(text)).toBeDefined();
  });

  it("names who is in, in the order given, with no button or picture", () => {
    const { container } = draw(waiting(["Caio", "Ana"], 2));
    const section = screen.getByRole("region", { name: "Sorteio da ordem" });
    expect(section.textContent).toBe(
      "Sorteio da ordemO sorteio pode ser feito quando os quatro amigos tiverem entrado.Já entraram:CaioAnaFaltam 2 amigos.",
    );
    expect(within(section).queryByRole("button")).toBeNull();
    expect(section.querySelector("[aria-hidden]")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
  });

  it("lists two friends with one name twice, and an empty name as a stand-in", () => {
    draw(waiting(["Ana", "Ana", ""], 1));
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Ana",
      "Ana",
      "Amigo sem nome",
    ]);
  });
});

describe("draft-order: the order", () => {
  it("is a numbered list under the year's heading, as the positions say", () => {
    draw({ order, start: null });
    const section = screen.getByRole("region", {
      name: "Ordem do draft de 2027",
    });
    const list = within(section).getByRole("list");
    expect(list.tagName).toBe("OL");
    const spans = [...list.querySelectorAll("li > span:last-child")];
    expect(spans.map((span) => span.textContent)).toEqual([
      "Caio",
      "Ana",
      "Duda",
      "Bia",
    ]);
    expect(screen.queryByRole("button", { name: /Sortear/ })).toBeNull();
  });

  it("shows each friend's picture: photo, initials or ghost", () => {
    const players = [
      player(1, "Ana", 0, "https://example.com/a.png"),
      player(2, "Bia", null),
      player(3, "", 2),
      player(4, "", 3, "https://example.com/d.png"),
    ];
    draw({
      order: { year: 2027, startedAt: STARTED, players, hasPicks: false },
      start: null,
    });
    const [ana, bia, ghost, photo] = screen.getAllByRole("listitem");
    expect(ana.querySelector("img")?.getAttribute("src")).toBe(
      "https://example.com/a.png",
    );
    const off = bia.querySelector("[aria-hidden]")!;
    expect(off.textContent).toBe("B");
    expect(off.classList.contains(avatar.neutral)).toBe(true);
    expect(ghost.querySelector("svg")).not.toBeNull();
    expect(ghost.textContent).toBe("Amigo sem nome");
    expect(photo.querySelector("img")).not.toBeNull();
    expect(photo.textContent).toBe("Amigo sem nome");
  });

  it("stands above next year's start when both apply", () => {
    draw({ order, start: { kind: "ready", years: [2028] } });
    expect(headings()).toEqual([
      "H1 Olá, Ana!",
      "H2 Ordem do draft de 2027",
      "H2 Sorteio da ordem",
    ]);
  });

  it("shows neither part when there is nothing to say", () => {
    draw({ order: null, start: null });
    expect(headings()).toEqual(["H1 Olá, Ana!"]);
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("sits between the greeting and Sair", () => {
    draw({ order, start: null });
    const list = screen.getByRole("list");
    const follows = (a: Node, b: Node) =>
      !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(screen.getByRole("heading", { level: 1 }), list)).toBe(true);
    expect(follows(list, screen.getByRole("button", { name: "Sair" }))).toBe(
      true,
    );
  });
});

describe("draft-order criterion 6: accessibility of the five views", () => {
  useFakeDialog();

  it("someone missing: no violation", async () => {
    await expectNoA11yViolations(draw(waiting(["Ana"], 3)).container);
  });

  it("the year choice: no violation, and only native controls", async () => {
    const { container } = draw(ready);
    expect(
      screen.getByText(
        "Os quatro amigos já entraram. Qualquer um pode fazer o sorteio.",
      ),
    ).toBeDefined();
    // Native controls in the page's own tab order work by keyboard.
    const controls = container.querySelectorAll("input, button");
    expect(controls).toHaveLength(4);
    expect(
      container.querySelector("[tabindex]:not([tabindex='-1'])"),
    ).toBeNull();
    await expectNoA11yViolations(container);
  });

  it("the confirmation: no violation, with the dice hidden", async () => {
    const { container } = draw(ready);
    fireEvent.click(
      screen.getByRole("button", { name: "Sortear a ordem de 2027" }),
    );
    for (const name of ["Sortear a ordem de 2027", "Confirmar sorteio"]) {
      const icon = screen.getByRole("button", { name }).querySelector("svg")!;
      expect(icon.classList.contains("lucide-dices"), name).toBe(true);
      expect(icon.getAttribute("aria-hidden")).toBe("true");
    }
    await expectNoA11yViolations(container);
  });

  it("the failure message: no violation", async () => {
    const { container } = draw(ready, true);
    fireEvent.click(
      screen.getByRole("button", { name: "Sortear a ordem de 2027" }),
    );
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar sorteio" }),
      );
    });
    expect(screen.getByRole("alert")).toBeDefined();
    await expectNoA11yViolations(container);
  });

  it("the order: no violation", async () => {
    await expectNoA11yViolations(draw({ order, start: null }).container);
  });
});
