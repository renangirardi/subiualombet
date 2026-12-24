import { getDb } from "./getDb";

const PING_TIMEOUT_MS = 5000;

function runTrivialQuery(): Promise<unknown> {
  return getDb().$queryRaw`SELECT 1`;
}

/** Rejects when the database does not answer a trivial query in time. */
export async function pingDatabase(
  query: () => Promise<unknown> = runTrivialQuery,
  timeoutMs: number = PING_TIMEOUT_MS,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("Database ping timeout")),
      timeoutMs,
    );
  });
  try {
    await Promise.race([query(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
