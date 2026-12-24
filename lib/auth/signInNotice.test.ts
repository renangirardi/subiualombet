import { describe, expect, it } from "vitest";
import { readSignInNotice } from "./signInNotice";

describe("readSignInNotice", () => {
  it.each([
    [undefined, null],
    ["", null],
    ["not_on_list", "refused"],
    ["access_denied", "cancelled"],
    ["<script>", "failed"],
    [["not_on_list", "not_on_list"], "failed"],
  ])("maps %o to %o", (error, notice) => {
    expect(readSignInNotice(error)).toBe(notice);
  });
});
