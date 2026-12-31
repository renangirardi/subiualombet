// Criteria 1 and 2 of docs/features/live-home.md from the stored records to
// Ana's open `/`: the page, the route it asks and the state it shows. Only the
// session and the queries are stand-ins; `api/home/route.db.test.ts` runs the
// real ones.
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInFriend } from "@/lib/auth/getSignedInFriend";
import { findFriends, findSeasons } from "@/lib/db/seasons";
import { GET } from "./api/home/route";
import HomePage from "./page";

vi.mock("@/lib/auth/getSignedInFriend", () => ({ getSignedInFriend: vi.fn() }));
vi.mock("@/lib/db/seasons", () => ({
  findSeasons: vi.fn(),
  findFriends: vi.fn(),
}));
vi.mock("./draftActions", () => ({
  startDraftAction: vi.fn(),
  undoDraftAction: vi.fn(),
}));

type Season = Awaited<ReturnType<typeof findSeasons>>[number];

const NAMES = ["Ana", "Bia", "Caio", "Duda"];
const emailOf = (name: string) => `${name.toLowerCase()}@example.com`;

/** What is stored: who has signed in, and the drafts. */
let signedIn: string[];
let seasons: Season[];
let requests = 0;

function saveDraft(year: number, moment: string, names = NAMES) {
  const players = names.map((name, index) => ({
    position: index + 1,
    user: { email: emailOf(name), name, imageUrl: null },
  }));
  const createdAt = new Date(moment);
  seasons = [{ year, createdAt, players, picks: [], extraRounds: [] }];
}

function savePick() {
  const pick = { number: 1, name: "Pelé", normalizedName: "pele" };
  seasons = seasons.map((season) => ({ ...season, picks: [pick] }));
}

/** The route, answering as late as the criterion allows: under 1 second. */
async function answerLate(url: string) {
  expect(url).toBe("/api/home");
  requests += 1;
  await new Promise((resolve) => setTimeout(resolve, 999));
  return GET();
}

const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-06-15T12:00:00Z"));
  vi.stubEnv("ALLOWED_EMAILS", NAMES.map(emailOf).join(","));
  signedIn = ["Ana", "Bia", "Caio"];
  seasons = [];
  requests = 0;
  vi.mocked(getSignedInFriend).mockResolvedValue({
    id: "Ana",
    email: emailOf("Ana"),
    name: "Ana",
    imageUrl: null,
    listPosition: 0,
  });
  vi.mocked(findFriends).mockImplementation((async () =>
    signedIn.map((name) => ({
      id: name,
      email: emailOf(name),
      name,
    }))) as never);
  vi.mocked(findSeasons).mockImplementation((async (years: number[]) =>
    seasons.filter((season) => years.includes(season.year))) as never);
  vi.stubGlobal("fetch", vi.fn(answerLate));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

async function openHome() {
  const searchParams = Promise.resolve({});
  render(await HomePage({ searchParams }));
}

const button = (name: string | RegExp) =>
  screen.queryByRole("button", { name });
const heading = (name: string) => screen.queryByRole("heading", { name });
const names = () =>
  screen.getAllByRole("listitem").map((item) => item.textContent);

describe("live-home criterion 1: it follows", () => {
  it("shows within 5 seconds of being saved: the last sign-in, a draw, an undo, a new draw and the first pick", async () => {
    await openHome();
    expect(screen.getByText("Falta 1 amigo.")).toBeDefined();
    // Just after a request left, the worst moment to save something.
    await pass(2000);

    signedIn = NAMES;
    await pass(5000);
    expect(button("Sortear a ordem de 2027")).not.toBeNull();
    expect(screen.queryByText("Falta 1 amigo.")).toBeNull();

    saveDraft(2027, "2027-06-15T12:00:10.000Z");
    await pass(5000);
    expect(heading("Ordem do draft de 2027")).not.toBeNull();
    expect(button("Sortear a ordem de 2027")).toBeNull();
    expect(names()).toHaveLength(4);

    seasons = [];
    await pass(5000);
    expect(heading("Ordem do draft de 2027")).toBeNull();
    expect(button("Sortear a ordem de 2027")).not.toBeNull();

    saveDraft(2027, "2027-06-15T12:00:20.000Z", [...NAMES].reverse());
    await pass(5000);
    expect(names()[0]).toContain("Duda");
    expect(button("Desfazer o sorteio de 2027")).not.toBeNull();

    savePick();
    await pass(5000);
    expect(button("Desfazer o sorteio de 2027")).toBeNull();
    expect(heading("Ordem do draft de 2027")).not.toBeNull();
    expect(
      screen.getByRole("link", { name: "Abrir o draft de 2027" }),
    ).toBeDefined();
  });
});

describe("live-home criterion 2: the turn of the year", () => {
  const radio = () => screen.queryByRole("radio", { name: "2028" });
  const start2028 = () => button("Sortear a ordem de 2028");

  it("gains the start of 2028 at the next update from 1 December, São Paulo time", async () => {
    vi.setSystemTime(new Date("2027-12-01T02:59:50Z"));
    signedIn = NAMES;
    saveDraft(2027, "2027-06-15T12:00:00.000Z");
    await openHome();
    await pass(5000);
    expect(start2028()).toBeNull();
    // 03:00:00Z is midnight of 1 December in São Paulo.
    await pass(10_000);
    expect(start2028()).not.toBeNull();
    expect(radio()).toBeNull();
    expect(heading("Ordem do draft de 2027")).not.toBeNull();
  });

  it("gains it on a return to the tab, when the page was over", async () => {
    vi.setSystemTime(new Date("2027-11-30T12:00:00Z"));
    signedIn = NAMES;
    saveDraft(2027, "2027-06-15T12:00:00.000Z");
    savePick();
    await openHome();
    vi.setSystemTime(new Date("2027-12-01T03:00:00Z"));
    await pass(60_000);
    expect(requests).toBe(0);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await pass(1000);
    expect(start2028()).not.toBeNull();
  });

  it("loses the order of a year that ended, on 1 January", async () => {
    vi.setSystemTime(new Date("2028-01-01T02:59:50Z"));
    signedIn = NAMES;
    saveDraft(2027, "2027-06-15T12:00:00.000Z");
    await openHome();
    expect(heading("Ordem do draft de 2027")).not.toBeNull();
    await pass(15_000);
    expect(heading("Ordem do draft de 2027")).toBeNull();
    expect(button("Sortear a ordem de 2028")).not.toBeNull();
    expect(screen.getByRole("status").textContent).toBe(
      "A ordem de 2027 não está mais nesta página.",
    );
  });
});
