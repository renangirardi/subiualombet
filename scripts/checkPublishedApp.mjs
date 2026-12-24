// Starts the built app and sends it the test sign-in's cookie, which it must
// ignore (docs/features/test-sign-in.md, criterion 4). Run it after
// `npm run build`. CI runs it in the `build` job. It needs no database: an
// accepted cookie would show the "unavailable" page. The same page must link
// one tab icon that answers as SVG (welcome-illustration, criterion 5).
import { spawn } from "node:child_process";
import { createServer } from "node:net";
// Plain TypeScript without imports, which Node runs as it is.
import { encodeTestCookie, TEST_COOKIE } from "../lib/auth/testCookie.ts";
import { messages } from "../lib/messages/messages.ts";

const FRIENDS = ["ana", "bia", "caio", "duda"].map((n) => `${n}@example.com`);
const START_LIMIT_MS = 60_000;

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer().once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/** `npm start` without npm between, so the server can be stopped everywhere. */
function startApp(port, nodeEnv) {
  const env = {
    ...process.env,
    ALLOWED_EMAILS: FRIENDS.join(","),
    // Empty wins over .env.local: no Google sign-in, and never a real database.
    BETTER_AUTH_SECRET: "",
    BETTER_AUTH_URL: "",
    GOOGLE_CLIENT_ID: "",
    GOOGLE_CLIENT_SECRET: "",
    DATABASE_URL: "postgresql://nobody@127.0.0.1:1/none",
  };
  delete env.NODE_ENV;
  if (nodeEnv) env.NODE_ENV = nodeEnv;
  return spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port)],
    { env, stdio: ["ignore", "ignore", "inherit"] },
  );
}

async function fetchHome(app, port) {
  const value = encodeTestCookie(FRIENDS[0], new Date(Date.now() - 1000));
  const cookie = `${TEST_COOKIE}=${encodeURIComponent(value)}`;
  const deadline = Date.now() + START_LIMIT_MS;
  while (Date.now() < deadline && app.exitCode === null) {
    try {
      return await fetch(`http://localhost:${port}/`, {
        headers: { cookie },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error("the built app did not answer; run `npm run build` first");
}

function findProblems(status, html) {
  const problems = [];
  if (status !== 200) problems.push(`status ${status}`);
  if (!html.includes(messages.signIn.button)) problems.push("no Google button");
  if (html.includes(messages.signedIn.greeting(""))) problems.push("greeting");
  if (html.includes(messages.signedIn.greeting("Ana")))
    problems.push("greeting by name");
  if (html.includes(messages.signedIn.signOut))
    problems.push("sign-out button");
  if (html.includes(messages.testSignIn.heading)) problems.push("test section");
  return problems;
}

async function findIconProblems(html, port) {
  const links = (html.match(/<link\b[^>]*>/g) ?? []).filter((tag) =>
    /\srel="icon"/.test(tag),
  );
  if (links.length !== 1) return [`${links.length} icon links`];
  const href = /\shref="([^"]+)"/.exec(links[0])?.[1];
  if (!href) return ["icon link without an address"];
  const response = await fetch(new URL(href, `http://localhost:${port}/`), {
    signal: AbortSignal.timeout(10_000),
  });
  const type = response.headers.get("content-type") ?? "";
  const body = await response.text();
  const problems = [];
  if (response.status !== 200) problems.push(`icon status ${response.status}`);
  if (!type.startsWith("image/svg+xml")) problems.push(`icon type ${type}`);
  if (!body.startsWith("<svg")) problems.push("icon is not an SVG");
  return problems;
}

async function check(nodeEnv) {
  const port = await freePort();
  const app = startApp(port, nodeEnv);
  try {
    const response = await fetchHome(app, port);
    const html = await response.text();
    return [
      ...findProblems(response.status, html),
      ...(await findIconProblems(html, port)),
    ];
  } finally {
    app.kill();
  }
}

let failed = false;
// The second run: a built app given `development` must refuse all the same.
for (const nodeEnv of [undefined, "development"]) {
  const label = `NODE_ENV ${nodeEnv ?? "unset"} at start`;
  const problems = await check(nodeEnv);
  failed ||= problems.length > 0;
  console.log(
    `check:published, ${label}: ${problems.join(", ") || "cookie refused, icon served"}`,
  );
}
process.exit(failed ? 1 : 0);
