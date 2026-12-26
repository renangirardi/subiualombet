// Criteria 5 and 6 of docs/features/season-lists.md: the second link of the
// order on `/`, also when it arrives or goes by itself.
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { announcer } from "@/testing/liveDraft.harness";
import {
  DRAWN,
  PICKED,
  READY,
  TEXTS,
  drawHome,
  home,
  homeUpdate,
  orderOf,
  ready,
  setUpLiveHome,
} from "@/testing/liveHome.harness";
import { cssRules } from "@/testing/cssRules";
import styles from "./draft.module.css";

setUpFakeDialog();
setUpLiveHome();

const links = () =>
  screen
    .queryAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);
const listsLink = () =>
  screen.getByRole("link", { name: "Listas e capitães de 2027" });
const DRAFT = ["Abrir o draft de 2027", "/seasons/2027/draft"];
const LISTS = ["Listas e capitães de 2027", "/seasons/2027"];

describe("season-lists criterion 5: the way in", () => {
  it("is the draft's link, then the lists', once there is a pick", () => {
    drawHome(PICKED);
    expect(links()).toEqual([DRAFT, LISTS]);
  });

  it.each([
    ["no pick", DRAWN, [DRAFT]],
    ["no order", READY, []],
  ])("has no link to the lists with %s", (_, state, expected) => {
    drawHome(state);
    expect(links()).toEqual(expected);
  });

  it("appears with no reload at the first pick, without being announced", async () => {
    drawHome(DRAWN);
    await homeUpdate(PICKED);
    expect(links()).toEqual([DRAFT, LISTS]);
    // Only what live-home already told of a first pick.
    expect(announcer().textContent).toBe(TEXTS.picked);
  });

  // In December `/` offers 2028 while it still shows 2027.
  const DECEMBER = home(orderOf({ hasPicks: true }), ready(2028));

  it.each([
    ["goes when its order goes", home(null, ready(2028)), []],
    [
      "goes when a new order with no pick takes its place",
      home(orderOf({ year: 2028 })),
      [["Abrir o draft de 2028", "/seasons/2028/draft"]],
    ],
  ])("%s", async (_, next, expected) => {
    drawHome(DECEMBER);
    expect(links()).toEqual([DRAFT, LISTS]);
    await homeUpdate(next);
    expect(links()).toEqual(expected);
  });

  it("is a secondary button with the crown, hidden from readers", () => {
    drawHome(PICKED);
    expect(listsLink().className).toBe(styles.secondary);
    const icon = listsLink().querySelector("svg")!;
    expect(icon.classList.contains("lucide-crown")).toBe(true);
    expect(icon.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("season-lists criterion 6: `/` with both links", () => {
  it("has no accessibility violation", async () => {
    const { container } = drawHome(PICKED);
    expect(links()).toHaveLength(2);
    // axe waits on timers of its own.
    vi.useRealTimers();
    await expectNoA11yViolations(container);
  });

  it("reaches both by keyboard, each with a visible focus ring", () => {
    drawHome(PICKED);
    const rules = cssRules("components/draft/draft.module.css");
    for (const link of screen.getAllByRole("link")) {
      link.focus();
      expect(document.activeElement).toBe(link);
      expect(link.tabIndex).toBe(0);
    }
    for (const selector of [".button", ".secondary"]) {
      expect(rules.get(`${selector}:focus-visible`)!.outline).toBe(
        "var(--sizing-focus-ring) solid var(--color-moon)",
      );
    }
  });
});
