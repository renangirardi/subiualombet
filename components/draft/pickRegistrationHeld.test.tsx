// Criterion 4 of docs/features/pick-from-list.md: a registration on its way holds
// the list for up to 10 seconds, also one opened again meanwhile.
import { act } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { AddNamesResult } from "@/lib/names/nameSaving";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  button,
  dialog,
  focused,
  namesAction,
  openList,
  pickAction,
  pickButton,
  press,
  search,
  searchField,
  setUpFakeRoute,
  tick,
} from "@/testing/liveDraft.harness";
import { holdNames, register } from "@/testing/pickList.harness";
import {
  FAILED,
  added,
  alert,
  confirmation,
  offer,
  repeated,
  searching,
} from "@/testing/pickRegister.harness";

setUpFakeDialog();
setUpFakeRoute();

type Call = { answer: (result?: AddNamesResult) => Promise<void> };
const calls = new Set<Call>();

/** Holds the next call of the action; a lost call is one with no result. */
function holdCall(): Call {
  let resolve!: (result: AddNamesResult) => void;
  let reject!: (error: Error) => void;
  namesAction.mockReturnValueOnce(
    new Promise((done, failed) => {
      resolve = done;
      reject = failed;
    }),
  );
  const call: Call = {
    answer: (result) =>
      act(async () => {
        if (result) resolve(result);
        else reject(new TypeError("Failed to fetch"));
      }),
  };
  calls.add(call);
  return call;
}

// Every held call is ended, also by a test that only looks at the waiting.
afterEach(async () => {
  for (const call of calls) await call.answer(added);
  calls.clear();
});

const send = (name: string) => press(`Cadastrar e escolher “${name}”`);
const unavailable = (name: string) =>
  offer(name).getAttribute("aria-disabled") === "true";

async function reopen() {
  await press("Voltar");
  await openList();
}

/** "Gal" sent and not answered, on a list with another name to press. */
async function sending() {
  register("Gal Costa");
  const call = holdCall();
  await searching("Gal");
  await send("Gal");
  return call;
}

const LATE: [string, AddNamesResult | undefined][] = [
  ["a success", added],
  ["`repeated`", repeated("Gal")],
  ["a failure", { problem: "failed" }],
  ["a lost call", undefined],
];

describe("pick-from-list criterion 4: a list opened again during a call", () => {
  it("is held: button unavailable, text read-only, names inert, nothing sent", async () => {
    await sending();
    await reopen();
    expect(unavailable("Gal")).toBe(true);
    expect(searchField().readOnly).toBe(true);
    await send("Gal");
    await press("Gal Costa");
    expect(namesAction).toHaveBeenCalledOnce();
    expect(confirmation()).toBeNull();
    expect(dialog()).not.toBeNull();
  });

  it("is let go 10 seconds after the sending, not before, and then sends", async () => {
    await sending();
    await tick(4000);
    await reopen();
    await tick(5999);
    expect(unavailable("Gal")).toBe(true);
    expect(searchField().readOnly).toBe(true);
    await tick(1);
    expect(unavailable("Gal")).toBe(false);
    expect(searchField().readOnly).toBe(false);
    holdCall();
    await send("Gal");
    expect(namesAction).toHaveBeenCalledTimes(2);
    expect(unavailable("Gal")).toBe(true);
  });

  it.each(LATE)(
    "takes %s of the first call, after 10 seconds, as nothing to show",
    async (_, result) => {
      const first = await sending();
      await reopen();
      await tick(10_000);
      await first.answer(result);
      expect(confirmation()).toBeNull();
      expect(alert()).toBeNull();
      expect(unavailable("Gal")).toBe(false);
    },
  );

  it.each(LATE)(
    "lets %s of the first call leave the newer one as it is",
    async (_, result) => {
      const first = await sending();
      await reopen();
      await tick(10_000);
      const second = holdCall();
      await send("Gal");
      await first.answer(result);
      expect(confirmation()).toBeNull();
      expect(alert()).toBeNull();
      expect(unavailable("Gal")).toBe(true);
      expect(searchField().readOnly).toBe(true);
      await second.answer(added);
      expect(confirmation()!.textContent).toContain("Gal");
    },
  );
});

describe("pick-from-list criterion 4: the 10 seconds of each call", () => {
  it("counts them anew for a second call", async () => {
    await sending();
    await tick(10_000);
    holdCall();
    await send("Gal");
    await tick(9999);
    expect(unavailable("Gal")).toBe(true);
    await tick(1);
    expect(unavailable("Gal")).toBe(false);
  });

  it("does not cut short the call sent after one answered", async () => {
    const first = await sending();
    await tick(8000);
    await first.answer({ problem: "failed" });
    expect(unavailable("Gal")).toBe(false);
    holdCall();
    await send("Gal");
    await tick(2000);
    expect(unavailable("Gal")).toBe(true);
  });
});

describe("pick-from-list criterion 4: the same list after 10 seconds", () => {
  async function stalled() {
    const call = await sending();
    await tick(10_000);
    return call;
  }

  it("still confirms a late success, sending no pick by itself", async () => {
    const first = await stalled();
    await first.answer(added);
    expect(confirmation()!.textContent).toContain("Gal");
    expect(pickAction).not.toHaveBeenCalled();
  });

  it("still tells of a late failure by the button", async () => {
    const first = await stalled();
    await first.answer({ problem: "failed" });
    expect(alert()).toBe(FAILED);
  });

  it("shows a late failure by no other name's button", async () => {
    const first = await stalled();
    search("Nara");
    await first.answer({ problem: "failed" });
    expect(offer("Nara")).toBeDefined();
    expect(alert()).toBeNull();
  });

  // The first is answered in time, and the names it then asks for are late.
  it.each([
    ["with its name", ["Gal"]],
    ["without it", []],
  ])(
    "takes nothing from names that arrive %s after a second is sent",
    async (_, names) => {
      const first = holdCall();
      await searching("Gal");
      const asked = holdNames();
      await send("Gal");
      await tick(5000);
      await first.answer(repeated("Gal"));
      await tick(5000);
      const second = holdCall();
      search("Nara");
      await send("Nara");
      offer("Nara").focus();
      await asked[0].answer(...names);
      expect(confirmation()).toBeNull();
      expect(focused()).toBe(offer("Nara"));
      expect(alert()).toBeNull();
      expect(unavailable("Nara")).toBe(true);
      await second.answer(added);
      expect(confirmation()!.textContent).toContain("Nara");
    },
  );

  it("shows nothing of the first call once a second is on its way", async () => {
    const first = await stalled();
    const second = holdCall();
    search("Nara");
    await send("Nara");
    await first.answer(added);
    expect(confirmation()).toBeNull();
    expect(unavailable("Nara")).toBe(true);
    await second.answer(added);
    expect(confirmation()!.textContent).toContain("Nara");
  });
});

describe("pick-from-list criterion 4: a pick beside a registration", () => {
  it("leaves the button on the page available during the call", async () => {
    await sending();
    await press("Voltar");
    expect(pickButton()!.getAttribute("aria-disabled")).toBe("false");
    await openList();
    expect(dialog()).not.toBeNull();
  });

  it("picks a name once the list is let go, undisturbed by the late answer", async () => {
    const first = await sending();
    await tick(10_000);
    search("Gal Costa");
    await press("Gal Costa");
    await first.answer(added);
    expect(confirmation()!.textContent).toContain("Gal Costa");
    await act(async () => button("Confirmar escolha").click());
    expect(pickAction).toHaveBeenCalledOnce();
    expect(pickAction.mock.calls[0][0].get("name")).toBe("Gal Costa");
  });
});
