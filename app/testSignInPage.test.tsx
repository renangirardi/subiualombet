// The signed-out `/` in local development, as a browser shows it: the real
// check, offer and page. Only Next's request scope is fake.
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { messages } from "@/lib/messages/messages";
import { expectNoA11yViolations } from "@/testing/expectNoA11yViolations";
import { jar } from "@/testing/fakeNextRequest";
import HomePage from "./page";

vi.mock("next/headers", () => import("@/testing/fakeNextRequest"));

const LIST = [
  "ana@example.com",
  "bia@example.com",
  "caio@example.com",
  "duda@example.com",
].join(",");
const { heading, note, button, problems } = messages.testSignIn;

async function renderPage(error?: string) {
  const searchParams = Promise.resolve({ error });
  return render(await HomePage({ searchParams }));
}

function buttonNames(): (string | null)[] {
  return screen.getAllByRole("button").map((element) => element.textContent);
}

beforeEach(() => {
  jar.clear();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("ALLOWED_EMAILS", LIST);
  for (const name of [
    "BETTER_AUTH_SECRET",
    "BETTER_AUTH_URL",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
  ]) {
    vi.stubEnv(name, "");
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("criterion 1: offered locally", () => {
  it("shows Google's button, then Ana, Bia, Caio and Duda, accessibly", async () => {
    const { container } = await renderPage();
    expect(buttonNames()).toEqual([
      messages.signIn.button,
      ...["Ana", "Bia", "Caio", "Duda"].map(button),
    ]);
    expect(screen.getByRole("region", { name: heading })).toBeDefined();
    expect(screen.getByText(note)).toBeDefined();
    expect(container.innerHTML).not.toContain("@example.com");
    await expectNoA11yViolations(container);
  });
});

describe("edge cases of the test section", () => {
  it.each([
    ["missing", undefined, problems.invalid_list],
    ["of three addresses", "a@example.com,b@example.com,c@example.com", null],
    ["repeating an address", LIST.replace("bia@", "ana@"), null],
    [
      "with no @example.com address",
      "a@x.org,b@x.org,c@x.org,d@x.org",
      problems.none_made_up,
    ],
  ])(
    "shows no made-up friend and says why with a list %s",
    async (_, list, message) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.stubEnv("ALLOWED_EMAILS", list);
      const { container } = await renderPage();
      expect(buttonNames()).toEqual([messages.signIn.button]);
      expect(screen.getByText(message ?? problems.invalid_list)).toBeDefined();
      await expectNoA11yViolations(container);
    },
  );

  it("names ALLOWED_EMAILS and the four addresses it needs", () => {
    expect(problems.invalid_list).toContain("ALLOWED_EMAILS");
    expect(problems.invalid_list).toContain("quatro endereços diferentes");
  });

  it("keeps the section below the message named in the address", async () => {
    const { container } = await renderPage("sign_in_failed");
    const alert = screen.getByRole("alert");
    const section = screen.getByRole("region", { name: heading });
    expect(alert.textContent).toBe(messages.signIn.notices.failed);
    expect(
      alert.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await expectNoA11yViolations(container);
  });
});

describe("welcome-illustration", () => {
  it("criterion 1: locally, the drawing comes after the test sign-in", async () => {
    await renderPage();
    const main = screen.getByRole("main");
    const section = screen.getByRole("region", { name: heading });
    const drawing = main.lastElementChild!;
    expect(drawing.tagName).toBe("svg");
    expect(main.querySelectorAll("svg")).toHaveLength(1);
    expect(section.compareDocumentPosition(drawing)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });
});
