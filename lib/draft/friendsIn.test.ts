import { describe, expect, it } from "vitest";
import { friendsIn } from "./friendsIn";

const listed = ["ana@x.com", "bia@x.com", "caio@x.com", "duda@x.com"];
const record = (name: string) => ({ email: `${name}@x.com`, name });

describe("draft-order criterion 1: who is in", () => {
  it("gives the listed friends with a record, in the list's order", () => {
    const records = [record("caio"), record("ana")];
    expect(friendsIn(listed, records).map((f) => f.name)).toEqual([
      "ana",
      "caio",
    ]);
  });

  it("leaves out a record whose address is not listed", () => {
    const records = [record("eva"), record("duda")];
    expect(friendsIn(listed, records)).toEqual([record("duda")]);
  });

  it.each([
    ["no record", listed, []],
    ["an empty list", [], [record("ana")]],
  ])("is empty with %s", (_, list, records) => {
    expect(friendsIn(list, records)).toEqual([]);
  });
});
