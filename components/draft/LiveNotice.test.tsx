// The notice of docs/features/live-draft-room.md, and criterion 6's automated
// accessibility checks of the page with each one.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import {
  TEXTS,
  answerNow,
  announcer,
  boardOf,
  button,
  drawLive,
  heading,
  last,
  onScreen,
  queryButton,
  tick,
  setUpFakeRoute,
} from "@/testing/liveDraft.harness";
import { LiveNotice } from "./LiveNotice";

setUpFakeRoute();

const SENTENCES = [
  "Sem conexão com o draft. Esta página pode estar desatualizada.",
  "Tentando de novo. Se demorar, recarregue a página.",
];

describe("LiveNotice", () => {
  it("shows nothing without a notice", () => {
    const view = render(<LiveNotice notice={null} onResume={() => {}} />);
    expect(view.container.innerHTML).toBe("");
  });

  it("says that the page may be behind, with no button", () => {
    render(<LiveNotice notice="disconnected" onResume={() => {}} />);
    for (const sentence of SENTENCES) screen.getByText(sentence);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("offers to resume a paused page", () => {
    const onResume = vi.fn();
    render(<LiveNotice notice="paused" onResume={onResume} />);
    screen.getByText(TEXTS.paused);
    fireEvent.click(button(TEXTS.resume));
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it.each(["disconnected", "paused"] as const)(
    "has no live role when %s, so that it is not read twice",
    (notice) => {
      const view = render(<LiveNotice notice={notice} onResume={() => {}} />);
      expect(view.container.querySelector("[role], [aria-live]")).toBeNull();
    },
  );
});

describe("live-draft-room criterion 6: announced and usable", () => {
  const pages = [
    ["the board", boardOf()],
    ["'no draft'", null],
  ] as const;
  const notices = [
    ["no notice", 0, null],
    ["the disconnected notice", 6000, SENTENCES[0]],
    ["the paused notice", 30 * 60_000, TEXTS.paused],
  ] as const;
  const cases = pages.flatMap(([page, board]) =>
    notices.map(
      ([notice, wait, text]) => [page, notice, board, wait, text] as const,
    ),
  );

  it.each(cases)(
    "passes the accessibility checks on %s with %s",
    async (_, __, board, wait, text) => {
      const view = drawLive(board);
      await tick(wait);
      if (text) {
        const [shown] = screen.getAllByText(text, {
          ignore: "[role=status], [role=status] *",
        });
        // Above the heading, in the flow of the page.
        expect(
          shown.compareDocumentPosition(heading()) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      }
      vi.useRealTimers();
      await expectNoA11yViolations(view.container);
    },
  );

  it("shows one notice at a time, the pause winning over the disconnection", async () => {
    drawLive(boardOf());
    await tick(30 * 60_000);
    expect(queryButton(TEXTS.resume)).not.toBeNull();
    expect(onScreen(SENTENCES[0])).toBeNull();
  });

  it("keeps the board and its buttons while disconnected, and goes with the next update", async () => {
    drawLive(boardOf({ picks: [] }));
    await tick(6000);
    expect(button("Escolher este nome")).toBeDefined();
    if (last().signal.aborted) await tick(2000);
    await answerNow(boardOf());
    expect(onScreen(SENTENCES[0])).toBeNull();
    expect(announcer().textContent).toBe(TEXTS.reconnected);
    await act(async () => {});
  });
});
