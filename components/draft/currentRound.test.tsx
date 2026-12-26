// docs/features/current-round-first.md: the board as drawn (criteria 1, 2 and
// 5). The layout, the screen reader and forced colors are checked by hand.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { cssRules } from "@/testing/cssRules";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { CorrectionProvider } from "./CorrectionProvider";
import styles from "./draft.module.css";
import { DraftBoard } from "./DraftBoard";

const PLAYERS = ["Caio", "Ana", "Duda", "Bia"].map((name, index) => ({
  position: index + 1,
  name,
  imageUrl: null,
  listPosition: index,
}));
const FAMOUS = Array.from({ length: 20 }, (_, index) => `Famoso ${index + 1}`);
const COUNTS = Array.from({ length: 21 }, (_, picked) => picked);

/** Caio's board, so it has his correction buttons too. */
const draw = (picked: number) =>
  render(
    <CorrectionProvider action={vi.fn()}>
      <DraftBoard
        year={2027}
        startedAt="2027-01-05T12:00:00.000Z"
        players={PLAYERS}
        picks={FAMOUS.slice(0, picked)}
        onTurn={false}
        ownPosition={1}
      />
    </CorrectionProvider>,
  );

const headings = () => screen.getAllByRole("heading", { level: 2 });
/** The block of one round: its label, heading and turns. */
const blockOf = (heading: HTMLElement) => heading.parentElement!.parentElement!;

/** The Brief's table, a row for every four picks. */
const table = [
  [1, 2, 3, 4, 5],
  [2, 3, 4, 5, 1],
  [3, 4, 5, 1, 2],
  [4, 5, 1, 2, 3],
  [5, 1, 2, 3, 4],
  [1, 2, 3, 4, 5],
];

describe("current-round-first criterion 1: the order in the markup", () => {
  it.each(COUNTS)("with %i picks", (picked) => {
    draw(picked);
    const order = table[Math.floor(picked / 4)];
    expect(headings().map((each) => each.textContent)).toEqual(
      order.map((round) => `Rodada ${round}`),
    );
    for (const [index, heading] of headings().entries()) {
      const round = order[index];
      const first = 4 * round - 3;
      const block = blockOf(heading);
      const list = within(block).getByRole("list", {
        name: `Rodada ${round}`,
      });
      expect(list.getAttribute("start")).toBe(String(first));
      const items = within(list).getAllByRole("listitem");
      expect(items).toHaveLength(4);
      for (const [place, item] of items.entries()) {
        const turn = first + place;
        expect(item.textContent?.includes(`Famoso ${turn}`)).toBe(
          turn <= picked,
        );
      }
      expect(within(block).queryByText("Ordem inversa") !== null).toBe(
        round === 2 || round === 4,
      );
    }
  });

  it("is not changed by the stylesheet", () => {
    const rules = cssRules("components/draft/draft.module.css");
    for (const [selector, declarations] of rules) {
      expect(declarations, selector).not.toHaveProperty("order");
      expect(Object.values(declarations).join(), selector).not.toContain(
        "reverse",
      );
    }
  });
});

describe("current-round-first criterion 2: the state told in words", () => {
  it.each(COUNTS)("with %i picks", (picked) => {
    const { container } = draw(picked);
    const current = picked < 20 ? Math.floor(picked / 4) + 1 : null;
    const marked = container.querySelectorAll("[aria-current]");
    expect(screen.queryAllByText("Rodada atual")).toHaveLength(current ? 1 : 0);
    expect([...marked]).toEqual(current ? [headings()[0]] : []);
    if (current) {
      expect(marked[0].getAttribute("aria-current")).toBe("true");
      expect(headings()[0].textContent).toBe(`Rodada ${current}`);
    }
    // The class that draws the border, on the current round only.
    expect(
      headings().filter((each) =>
        blockOf(each).classList.contains(styles.current),
      ),
    ).toEqual(current ? [headings()[0]] : []);
    // On its own line, above the heading, in the round it speaks of.
    for (const heading of headings()) {
      const round = Number(heading.textContent!.split(" ")[1]);
      const label =
        current === null || round > current
          ? null
          : round === current
            ? "Rodada atual"
            : "Rodada encerrada";
      const above = heading.parentElement!.previousElementSibling;
      expect(above?.textContent ?? null, `round ${round}`).toBe(label);
    }
    expect(screen.queryAllByText("Rodada encerrada")).toHaveLength(
      current ? current - 1 : 0,
    );
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(headings()).toHaveLength(5);
  });

  it("borders the current round in the moon color", () => {
    const rules = cssRules("components/draft/draft.module.css");
    expect(rules.get(".current")?.border).toBe(
      "var(--sizing-border) solid var(--color-moon)",
    );
  });
});

describe("current-round-first criterion 5: automated accessibility", () => {
  it.each([0, 4, 19, 20])("has no violation with %i picks", async (picked) => {
    const { container } = draw(picked);
    await expectNoA11yViolations(container);
  });
});
