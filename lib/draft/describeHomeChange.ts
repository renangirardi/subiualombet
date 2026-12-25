import type { DraftState } from "./draftState";

export type HomeChange =
  | { kind: "drawn" | "redrawn" | "moved" | "gone"; year: number }
  | { kind: "picked" }
  | { kind: "joined"; count: number; missing: number }
  | { kind: "missing"; missing: number }
  | { kind: "ready" };

function orderChange(
  before: DraftState["order"],
  now: DraftState["order"],
): HomeChange | null {
  if (!now) return before && { kind: "gone", year: before.year };
  if (!before) return { kind: "drawn", year: now.year };
  if (before.year !== now.year) return { kind: "moved", year: now.year };
  if (before.startedAt !== now.startedAt) {
    return { kind: "redrawn", year: now.year };
  }
  return !before.hasPicks && now.hasPicks ? { kind: "picked" } : null;
}

function startChange(
  before: DraftState["start"],
  now: DraftState["start"],
): HomeChange | null {
  if (now?.kind === "ready") {
    return before?.kind === "waiting" ? { kind: "ready" } : null;
  }
  if (!now) return null;
  const { missing } = now;
  if (before?.kind !== "waiting") return { kind: "missing", missing };
  if (missing === before.missing) return null;
  return missing < before.missing
    ? { kind: "joined", count: before.missing - missing, missing }
    : { kind: "missing", missing };
}

/**
 * What there is to tell between two states of `/`, or null. A change of the
 * order is told alone. Years offered, names and photos are not told.
 */
export function describeHomeChange(
  before: DraftState,
  now: DraftState,
): HomeChange | null {
  return (
    orderChange(before.order, now.order) ?? startChange(before.start, now.start)
  );
}
