import { findNames } from "@/lib/db/names";
import { errorCode } from "@/lib/logging/errorCode";
import { logEvent } from "@/lib/logging/logEvent";
import { sortNames } from "@/lib/names/sortNames";

/** The registered names in the order shown, or "unavailable". */
export async function readNames() {
  try {
    return sortNames(await findNames());
  } catch (error) {
    logEvent("error", "names_read_failed", errorCode(error));
    return "unavailable";
  }
}
