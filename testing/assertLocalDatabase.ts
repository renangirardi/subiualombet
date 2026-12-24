const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/**
 * Tests delete records, so they accept only a database on this machine. A query
 * string is refused too: `?host=` would replace the host read here. The error
 * never carries the address, which holds a password.
 */
export function assertLocalDatabase(url: string): void {
  const parsed = URL.canParse(url) ? new URL(url) : null;
  const local =
    parsed !== null &&
    /^postgres(ql)?:$/.test(parsed.protocol) &&
    LOCAL_HOSTS.includes(parsed.hostname) &&
    parsed.search === "";
  if (!local) {
    throw new Error(
      "Refusing to run database tests: the database is not a local Postgres",
    );
  }
}
