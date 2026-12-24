import { pingDatabase } from "@/lib/db/pingDatabase";
import { logEvent } from "@/lib/logging/logEvent";

export const dynamic = "force-dynamic";

// The free database sleeps when idle and has a monthly hour budget, so a healthy
// answer is served from the CDN for an hour (docs/architecture.md,
// "Operations"). A failure is never cached.
const HEALTHY_CACHE = "public, max-age=0, s-maxage=3600";

export async function GET(): Promise<Response> {
  try {
    await pingDatabase();
  } catch {
    // The driver's message can carry connection details, so it is not logged.
    logEvent("error", "health_database_unreachable");
    return Response.json(
      { status: "error", db: "unreachable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  return Response.json(
    { status: "ok", db: "ok" },
    { headers: { "Cache-Control": HEALTHY_CACHE } },
  );
}
