// Beyond the criteria of docs/features/captain-choice.md: what one year's
// captains' page was telling or asking does not follow to another year's.
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  alert,
  chooseButton,
  confirmName,
  dialog,
  heading,
  holdAction,
  overOf,
  press,
  setUpHeldAction,
  TEXTS,
} from "@/testing/captainRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import SeasonPage from "./seasons/[year]/page";

vi.mock("./captainActions", async () => ({
  captainAction: (await import("@/testing/captainRoom.harness")).action,
}));
vi.mock("./readFriend", () => ({
  readFriend: async () => ({ email: "caio@example.com" }),
}));
vi.mock("./readCaptainView", () => ({
  readCaptainView: async (year: number) => ({ ...overOf(), year }),
}));

setUpFakeDialog();
setUpHeldAction();

const pageOf = (year: string) =>
  SeasonPage({ params: Promise.resolve({ year }) });

/** Opens 2027's page. `go` moves the same React tree to another year's. */
async function open2027() {
  const drawn = render(await pageOf("2027"));
  return async (year: string) => drawn.rerender(await pageOf(year));
}

describe("captain-choice: from one year's captains page to another's", () => {
  it("leaves the message of a failed choice behind", async () => {
    const go = await open2027();
    const answer = holdAction();
    await confirmName("Famoso 1");
    await answer("failed");
    await go("2027");
    expect(alert()).toBe(TEXTS.failed);

    await go("2028");
    expect(heading().textContent).toBe("Listas e capitães de 2028");
    expect(alert()).toBeNull();
  });

  it("leaves an open confirmation behind", async () => {
    const go = await open2027();
    await press(chooseButton("Famoso 1"));
    await go("2027");
    expect(dialog()).not.toBeNull();

    await go("2028");
    expect(heading().textContent).toBe("Listas e capitães de 2028");
    expect(dialog()).toBeNull();
  });
});
