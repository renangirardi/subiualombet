import { afterEach, describe, expect, it, vi } from "vitest";
import { pingDatabase } from "@/lib/db/pingDatabase";
import { GET } from "./route";

vi.mock("@/lib/db/pingDatabase", () => ({ pingDatabase: vi.fn() }));

afterEach(() => vi.restoreAllMocks());

describe("GET /api/health", () => {
  it("answers 200, cacheable for an hour, when the database answers", async () => {
    vi.mocked(pingDatabase).mockResolvedValue();
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=3600");
    expect(await response.json()).toEqual({ status: "ok", db: "ok" });
  });

  it("answers 503, never cached, without leaking the error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(pingDatabase).mockRejectedValue(new Error("host=secret"));
    const response = await GET();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      status: "error",
      db: "unreachable",
    });
  });
});
