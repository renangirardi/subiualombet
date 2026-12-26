// Criterion 3 of docs/features/pick-from-list.md: how the names arrive, or not.
// The route's own answers are in app/api/names/route.db.test.ts.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  holdNames,
  openList,
  search,
  searchField,
  useFakeNames as setUpFakeNames,
} from "@/testing/pickList.harness";
import { PickButton } from "./PickButton";
import { PickProvider } from "./PickProvider";

const replace = vi.fn();
const addNames = vi.fn();

const button = (name: string) => screen.getByRole("button", { name });
const status = () => screen.getByRole("status").textContent;
const alert = () => screen.queryByRole("alert")?.textContent ?? null;
const names = () =>
  within(screen.getByRole("dialog"))
    .queryAllByRole("listitem")
    .map((each) => each.textContent);

const LOADING = "Carregando os nomes…";
const FAILED = "Não foi possível carregar os nomes.";
const EMPTY = "Ainda não há nomes cadastrados. Escreva um nome para cadastrar.";

function draw() {
  addNames.mockReset();
  replace.mockReset();
  vi.stubGlobal("location", { replace });
  return render(
    <PickProvider action={vi.fn()} addNames={addNames}>
      <PickButton
        year={2027}
        startedAt="2027-01-05T12:00:00.000Z"
        number={1}
        picks={[]}
      />
    </PickProvider>,
  );
}

async function opened() {
  const asked = holdNames();
  const view = draw();
  await openList();
  return { asked, ...view };
}

const tick = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

setUpFakeDialog();
setUpFakeNames();
afterEach(() => {
  vi.useRealTimers();
});

describe("pick-from-list criterion 3: while the names are on their way", () => {
  it("says so, with a search field that already works and nothing to register", async () => {
    await opened();
    expect(status()).toBe(LOADING);
    search("Gal");
    expect(searchField().value).toBe("Gal");
    expect(screen.queryByRole("button", { name: /^Cadastrar/ })).toBeNull();
    expect(alert()).toBeNull();
  });

  it("asks the route once for an opening, uncached, however much is typed", async () => {
    const { asked } = await opened();
    search("a");
    await asked[0].answer("Ana Teste");
    search("an");
    search("");
    expect(asked).toHaveLength(1);
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe("/api/names");
    expect(asked[0].init.cache).toBe("no-store");
  });

  it("filters by the text typed while waiting", async () => {
    const { asked } = await opened();
    search("bia");
    await asked[0].answer("Ana Teste", "Bia Teste");
    expect(names()).toEqual(["Bia Teste"]);
  });

  it("asks again at each opening, showing what was registered meanwhile", async () => {
    const { asked } = await opened();
    await asked[0].answer("Pelé");
    fireEvent.click(button("Voltar"));
    await openList();
    expect(asked).toHaveLength(2);
    expect(status()).toBe(LOADING);
    await asked[1].answer("Gal", "Pelé");
    expect(names()).toEqual(["Gal", "Pelé"]);
  });
});

describe("pick-from-list criterion 3: each kind of failure", () => {
  type Fail = (asked: ReturnType<typeof holdNames>[number]) => Promise<void>;

  it.each<[string, Fail]>([
    ["no network", (r) => r.lose()],
    ["503", (r) => r.respond(503, { error: "UNAVAILABLE" })],
    ["500", (r) => r.respond(500, { names: ["Pelé"] })],
    ["201", (r) => r.respond(201, { names: ["Pelé"] })],
    ["another body", (r) => r.respond(200, { names: [1] })],
    ["a body with no names", (r) => r.respond(200, {})],
    ["no body", (r) => r.respond(200)],
  ])(
    "shows the message for %s, and Tentar de novo brings the names",
    async (_, fail) => {
      const { asked } = await opened();
      await fail(asked[0]);
      expect(alert()).toBe(FAILED);
      expect(status()).toBe("");
      expect(names()).toEqual([]);
      search("Gal");
      expect(screen.queryByRole("button", { name: /^Cadastrar/ })).toBeNull();
      // Nothing is asked again by itself.
      expect(asked).toHaveLength(1);
      search("");
      button("Tentar de novo").focus();
      fireEvent.click(button("Tentar de novo"));
      expect(document.activeElement).toBe(searchField());
      expect(status()).toBe(LOADING);
      expect(alert()).toBeNull();
      await asked[1].answer("Pelé");
      expect(names()).toEqual(["Pelé"]);
      expect(replace).not.toHaveBeenCalled();
    },
  );

  it("shows the message again when the retry fails too", async () => {
    const { asked } = await opened();
    await asked[0].lose();
    fireEvent.click(button("Tentar de novo"));
    await asked[1].lose();
    expect(alert()).toBe(FAILED);
  });

  it("gives up at 10 seconds with no answer, not before, abandoning the request", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { asked } = await opened();
    await tick(9_999);
    expect(status()).toBe(LOADING);
    expect(alert()).toBeNull();
    expect(asked[0].signal.aborted).toBe(false);
    await tick(1);
    expect(alert()).toBe(FAILED);
    expect(asked[0].signal.aborted).toBe(true);
    await asked[0].answer("Tarde Demais");
    expect(names()).toEqual([]);
    expect(alert()).toBe(FAILED);
  });

  it("counts the 10 seconds anew for a retry", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { asked } = await opened();
    await tick(10_000);
    fireEvent.click(button("Tentar de novo"));
    await tick(9_999);
    expect(status()).toBe(LOADING);
    await asked[1].answer("Pelé");
    await tick(20_000);
    expect(names()).toEqual(["Pelé"]);
    expect(alert()).toBeNull();
  });

  it("sends the browser to / on 401", async () => {
    const { asked } = await opened();
    await asked[0].respond(401, { error: "NOT_SIGNED_IN" });
    expect(replace).toHaveBeenCalledExactlyOnceWith("/");
    expect(alert()).toBeNull();
  });
});

describe("pick-from-list criterion 3: closing the dialog", () => {
  it("abandons the request", async () => {
    const { asked } = await opened();
    fireEvent.click(button("Voltar"));
    expect(asked[0].signal.aborted).toBe(true);
  });

  it("abandons the request of a page that goes", async () => {
    const { asked, unmount } = await opened();
    unmount();
    expect(asked[0].signal.aborted).toBe(true);
  });

  it("does not follow a 401 that arrives afterwards", async () => {
    const { asked } = await opened();
    fireEvent.click(button("Voltar"));
    await asked[0].respond(401, { error: "NOT_SIGNED_IN" });
    expect(replace).not.toHaveBeenCalled();
  });

  it("takes no late answer of an earlier opening into the next", async () => {
    const { asked } = await opened();
    fireEvent.click(button("Voltar"));
    await openList();
    await asked[0].answer("Antigo");
    expect(status()).toBe(LOADING);
    expect(names()).toEqual([]);
    await asked[1].answer("Novo");
    expect(names()).toEqual(["Novo"]);
  });
});

describe("pick-from-list criterion 3: nothing registered", () => {
  it("says so, and registers a name", async () => {
    const { asked } = await opened();
    addNames.mockResolvedValue({
      problem: null,
      added: 1,
      repeated: [],
      invalid: [],
    });
    await asked[0].answer();
    expect(status()).toBe(EMPTY);
    expect(names()).toEqual([]);
    search("Gal");
    expect(status()).toBe(EMPTY);
    await act(async () => {
      fireEvent.click(button("Cadastrar e escolher “Gal”"));
    });
    expect(
      screen.getByRole("dialog", { name: "Confirmar esta escolha?" })
        .textContent,
    ).toContain("Gal");
  });
});
