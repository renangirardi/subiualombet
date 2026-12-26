// Criteria 1, 2, 3 and 6 of docs/features/season-lists.md as the page's views
// draw them: the lists, what marks a captain, where one chooses, and the
// automated accessibility checks.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FriendSubstitute } from "@/components/art/FriendSubstitute";
import type { OverView } from "@/lib/draft/captain";
import {
  action,
  buttons,
  captainLine,
  confirmName,
  drawRoom,
  holdAction,
  overOf,
  setUpHeldAction,
} from "@/testing/captainRoom.harness";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { SeasonLists } from "./SeasonLists";

setUpFakeDialog();
setUpHeldAction();

const lists = () =>
  screen
    .getAllByRole("heading", { level: 3 })
    .map((title) => title.closest("li")!);
const namesIn = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .map((item) => item.firstElementChild!.textContent);
/** The names with the word "Capitão" beside them, list by list. */
const marked = () =>
  lists().map((list) =>
    within(list)
      .getAllByRole("listitem")
      .filter((item) => within(item).queryByText("Capitão"))
      .map((item) => item.firstElementChild!.textContent),
  );
const famous = (...turns: number[]) => turns.map((turn) => `Famoso ${turn}`);
const NONE = [[], [], [], []];
const FOUR = [["Famoso 1"], ["Famoso 2"], ["Famoso 3"], ["Famoso 4"]];

describe("season-lists criterion 1: the lists", () => {
  it("are four in draft order under one heading, names in turn order", () => {
    render(<SeasonLists view={overOf()} />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
      "As quatro listas",
    );
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual(["Caio", "Ana", "Duda", "Bia"]);
    expect(lists().map(namesIn)).toEqual([
      famous(1, 8, 9, 16, 17),
      famous(2, 7, 10, 15, 18),
      famous(3, 6, 11, 14, 19),
      famous(4, 5, 12, 13, 20),
    ]);
  });

  it("show markup in a picked or a friend's name as text", () => {
    const picks = ["<b>x</b>", ...overOf().friends[1].names, ...Array(14)];
    const view = overOf({
      picks: picks.map((name, index) => name ?? `Outro ${index}`),
      names: ["<i>Caio</i>", "Ana", "Duda", "Bia"],
    });
    render(<SeasonLists view={view} />);
    expect(namesIn(lists()[0])[0]).toBe("<b>x</b>");
    expect(screen.getByRole("heading", { name: "<i>Caio</i>" })).toBeDefined();
    expect(document.querySelector("b, i")).toBeNull();
  });

  it("head a friend with no name, and two with the same one", () => {
    render(<SeasonLists view={overOf({ names: ["", "Ana", "Ana", "Bia"] })} />);
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual(["Amigo sem nome", "Ana", "Ana", "Bia"]);
    expect(namesIn(lists()[2])).toEqual(famous(3, 6, 11, 14, 19));
  });

  it("give a friend no longer on the list the neutral picture", () => {
    const view: OverView = overOf();
    view.friends[3].player = { ...view.friends[3].player, listPosition: null };
    const neutral = render(<FriendSubstitute listPosition={null} name="Bia" />);
    const picture = neutral.container.innerHTML;
    neutral.unmount();
    render(<SeasonLists view={view} />);
    expect(lists()[3].innerHTML).toContain(picture);
    expect(namesIn(lists()[3])).toHaveLength(5);
  });
});

describe("season-lists criterion 2: captains marked", () => {
  it.each([
    {
      who: "a player who has not chosen",
      own: 1,
      captains: [null, 2],
      states: ["Ainda não escolheu", "Já escolheu", null, null],
      names: NONE,
    },
    {
      who: "a player who has chosen",
      own: 1,
      captains: [1, 2],
      states: [null, null, "Ainda não escolheu", "Ainda não escolheu"],
      names: [["Famoso 1"], ["Famoso 2"], [], []],
    },
    {
      who: "someone who is not a player",
      own: null,
      captains: [null, 2],
      states: ["Ainda não escolheu", null, null, null],
      names: [[], ["Famoso 2"], [], []],
    },
  ])("says to $who the state or the mark", ({ own, captains, ...shown }) => {
    render(<SeasonLists view={overOf({ own, captains })} />);
    expect(marked()).toEqual(shown.names);
    lists().forEach((list, index) => {
      const line = within(list).queryByText(/^Capitão: /);
      // A list says the state or marks a name, never both.
      if (shown.names[index].length) expect(line).toBeNull();
      else {
        const state = shown.states[index] ?? "Ainda não escolheu";
        expect(line!.textContent).toBe(`Capitão: ${state}`);
      }
    });
  });

  it("marks one name in each list with all four chosen", () => {
    render(<SeasonLists view={overOf({ captains: [1, 2, 3, 4] })} />);
    expect(marked()).toEqual(FOUR);
    expect(screen.queryByText(/^Capitão: /)).toBeNull();
  });
});

describe("season-lists criterion 3: the choice still works", () => {
  it('has "Escolher" only on the five names under "Seu capitão"', () => {
    drawRoom();
    const own = screen
      .getByRole("heading", { name: "Seu capitão" })
      .closest("section")!;
    expect(buttons()).toHaveLength(5);
    expect(within(own).getAllByRole("button")).toEqual(buttons());
    for (const list of lists()) {
      expect(within(list).queryByRole("button")).toBeNull();
    }
  });

  it("focuses the captain's line after a choice, and marks the lists", async () => {
    const { page } = drawRoom(overOf({ captains: [null, 2, 3] }));
    expect(marked()).toEqual(NONE);
    const answer = holdAction();
    await confirmName("Famoso 8");
    await answer(null, () => page(overOf({ captains: [8, 2, 3] })));
    expect(action).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(captainLine());
    expect(captainLine()!.textContent).toBe("Famoso 8");
    expect(marked()).toEqual([["Famoso 8"], ["Famoso 2"], ["Famoso 3"], []]);
  });
});

describe("season-lists criterion 6: usable", () => {
  it('marks with the word "Capitão" beside the name, the icon hidden', () => {
    render(<SeasonLists view={overOf({ captains: [8] })} />);
    const mark = screen.getByText("Capitão");
    expect(mark.closest("li")!.textContent).toBe("Famoso 8Capitão");
    expect(mark.closest('[aria-hidden="true"]')).toBeNull();
    const icon = mark.querySelector("svg")!;
    expect(icon.classList.contains("lucide-crown")).toBe(true);
    expect(icon.getAttribute("aria-hidden")).toBe("true");
  });

  it.each([
    ["before the choice", overOf({ captains: [null, 2] })],
    ["after it", overOf({ captains: [1, 2, 3, 4] })],
    ["for someone who is not a player", overOf({ own: null, captains: [1] })],
  ])("has no accessibility violation %s", async (_, view) => {
    const { container } = drawRoom(view);
    expect(lists()).toHaveLength(4);
    await expectNoA11yViolations(container);
  });
});
