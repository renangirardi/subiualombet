// Whether an update was applied while a server action's call was on its way.
import { describe, expect, it } from "vitest";
import { createCallLedger } from "./callLedger";

function held() {
  let end!: () => void;
  let fail!: () => void;
  const call = new Promise<void>((resolve, reject) => {
    end = resolve;
    fail = () => reject(new Error("lost"));
  });
  return { call: () => call, end, fail };
}

describe("live-draft-room: the call ledger", () => {
  it("has met no update before any, nor one applied with no call", () => {
    const ledger = createCallLedger();
    expect(ledger.metUpdate()).toBe(false);
  });

  it("keeps the mark of an update after the call has ended", async () => {
    const ledger = createCallLedger();
    const one = held();
    const done = ledger.during(one.call);
    ledger.updated();
    one.end();
    await done;
    expect(ledger.metUpdate()).toBe(true);
  });

  it("starts afresh with the next call, after one that met an update", async () => {
    const ledger = createCallLedger();
    await ledger.during(async () => ledger.updated());
    await ledger.during(async () => {});
    expect(ledger.metUpdate()).toBe(false);
  });

  it("keeps the first call's mark while two overlap, and counts a failed one as ended", async () => {
    const ledger = createCallLedger();
    const one = held();
    const first = ledger.during(one.call);
    ledger.updated();
    const two = held();
    const second = ledger.during(two.call);
    expect(ledger.metUpdate()).toBe(true);
    one.fail();
    await expect(first).rejects.toThrow("lost");
    two.end();
    await second;
    await ledger.during(async () => {});
    expect(ledger.metUpdate()).toBe(false);
  });
});
