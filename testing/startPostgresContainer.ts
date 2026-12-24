import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const IMAGE = "postgres:17-alpine";
const READY_ATTEMPTS = 60;

function docker(...args: string[]): string {
  return execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

async function waitUntilReady(id: string): Promise<void> {
  for (let attempt = 0; attempt < READY_ATTEMPTS; attempt += 1) {
    try {
      // Over TCP: the server used during initialisation listens on a socket only.
      docker("exec", id, "pg_isready", "-h", "127.0.0.1");
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw new Error("Postgres did not become ready");
}

/**
 * A disposable Postgres on a random local port, or null where Docker cannot
 * provide one. `stop` removes it with its data.
 */
export async function startPostgresContainer() {
  let id = "";
  const stop = () => {
    if (id) docker("rm", "--force", "--volumes", id);
  };
  try {
    const password = randomUUID();
    id = docker(
      ...["run", "--detach", "--publish", "127.0.0.1::5432"],
      ...["--env", `POSTGRES_PASSWORD=${password}`, IMAGE],
    );
    await waitUntilReady(id);
    const address = docker("port", id, "5432/tcp").split("\n")[0];
    return {
      url: `postgresql://postgres:${password}@${address}/postgres`,
      stop,
    };
  } catch {
    stop();
    return null;
  }
}
