// Stands in for `app/readDraftState` in suites without a database: Ana is in
// and three are missing, so the page gains no button and no picture.
import type { DraftState } from "@/lib/draft/draftState";

export async function readDraftState(): Promise<DraftState | "unavailable"> {
  return {
    order: null,
    start: { kind: "waiting", names: ["Ana"], missing: 3 },
  };
}
