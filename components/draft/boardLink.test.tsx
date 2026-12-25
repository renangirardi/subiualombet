// The link from the order of `/` to the year's page: criteria 3 and 6 of
// docs/features/draft-board.md.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SignedInView } from "@/components/auth/SignedInView";
import type { DraftState } from "@/lib/draft/draftState";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog } from "@/testing/fakeDialog";
import styles from "./draft.module.css";
import { DraftSection } from "./DraftSection";

const players = ["Caio", "Ana", "Duda", "Bia"].map((name, index) => ({
  position: index + 1,
  name,
  imageUrl: null,
  listPosition: index,
}));
const order = (year: number) => ({
  year,
  startedAt: "2027-01-05T12:00:00.000Z",
  players,
  hasPicks: false,
});

function draw(state: DraftState) {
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
        startAction={async () => ({ failed: false })}
        undoAction={async () => ({ problem: null })}
      />
    </SignedInView>,
  );
}

const follows = (a: Node, b: Node) =>
  !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("draft-board criterion 3: from `/` to the board", () => {
  useFakeDialog();

  it.each([2026, 2027])(
    "has one link naming %i, to that year's page",
    (year) => {
      draw({ order: order(year), start: null });
      const links = screen.getAllByRole("link");
      expect(links).toHaveLength(1);
      expect(links[0].textContent).toBe(`Abrir o draft de ${year}`);
      expect(links[0].getAttribute("href")).toBe(`/seasons/${year}/draft`);
    },
  );

  it("is a primary button with the numbered list, hidden from readers", () => {
    draw({ order: order(2027), start: null });
    const link = screen.getByRole("link", { name: "Abrir o draft de 2027" });
    expect(link.className).toBe(styles.button);
    const icon = link.querySelector("svg")!;
    expect(icon.classList.contains("lucide-list-ordered")).toBe(true);
    expect(icon.getAttribute("aria-hidden")).toBe("true");
  });

  it("stands between the list and the undo button", () => {
    draw({ order: order(2027), start: null });
    const link = screen.getByRole("link");
    const undo = screen.getByRole("button", {
      name: "Desfazer o sorteio de 2027",
    });
    expect(follows(screen.getByRole("list"), link)).toBe(true);
    expect(follows(link, undo)).toBe(true);
  });

  it("names the year of the order, not the one still to be started", () => {
    draw({ order: order(2027), start: { kind: "ready", years: [2028] } });
    expect(screen.getAllByRole("link").map((l) => l.textContent)).toEqual([
      "Abrir o draft de 2027",
    ]);
  });

  it.each<[string, DraftState["start"]]>([
    [
      "while someone is missing",
      { kind: "waiting", names: ["Ana"], missing: 3 },
    ],
    ["at the year choice", { kind: "ready", years: [2027, 2028] }],
    ["with nothing to say", null],
  ])("has no link %s, with no order", (_, start) => {
    draw({ order: null, start });
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("criterion 6: `/` with the link has no accessibility violation", async () => {
    const { container } = draw({ order: order(2027), start: null });
    expect(screen.getByRole("link")).toBeDefined();
    await expectNoA11yViolations(container);
  });
});
