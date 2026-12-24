import { describe, expect, it } from "vitest";
import { pingDatabase } from "./pingDatabase";

describe("pingDatabase", () => {
  it("resolves when the query answers", async () => {
    await expect(pingDatabase(async () => 1)).resolves.toBeUndefined();
  });

  it("rejects when the query fails", async () => {
    const query = () => Promise.reject(new Error("refused"));
    await expect(pingDatabase(query)).rejects.toThrow("refused");
  });

  it("rejects when the query takes too long", async () => {
    const never = () => new Promise(() => {});
    await expect(pingDatabase(never, 10)).rejects.toThrow("timeout");
  });
});
