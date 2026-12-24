import { vi } from "vitest";
import type { Auth } from "@/lib/auth/createAuth";

export const ORIGIN = "http://localhost:3000";

export type FakeProfile = {
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
  sub?: string;
};

function segment(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/** Answers Google's token endpoint. No other request leaves the test. */
export function fakeGoogleTokens(profile: FakeProfile): void {
  const claims = { sub: profile.sub ?? profile.email, ...profile };
  const idToken = `${segment({ alg: "RS256" })}.${segment(claims)}.signature`;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url !== "https://oauth2.googleapis.com/token") {
      throw new Error(`Unexpected request in a test: ${url}`);
    }
    return Response.json({
      access_token: "fake-access-token",
      refresh_token: "fake-refresh-token",
      id_token: idToken,
      token_type: "Bearer",
      expires_in: 3600,
    });
  });
}

/** A browser's cookie jar, as far as these tests need one. */
export class Cookies {
  private readonly jar = new Map<string, string>();

  take(response: Response): void {
    for (const line of response.headers.getSetCookie()) {
      const [pair, ...attributes] = line.split(";");
      const at = pair.indexOf("=");
      const name = pair.slice(0, at);
      const removed = attributes.some((a) => a.trim() === "Max-Age=0");
      if (removed) this.jar.delete(name);
      else this.jar.set(name, pair.slice(at + 1));
    }
  }

  names(): string[] {
    return [...this.jar.keys()];
  }

  header(): string {
    return [...this.jar].map(([name, value]) => `${name}=${value}`).join("; ");
  }
}

export function post(path: string, body: object, cookies = new Cookies()) {
  return new Request(`${ORIGIN}/api/auth${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
      cookie: cookies.header(),
    },
    body: JSON.stringify(body),
  });
}

/** The whole redirect sign-in, from the button to the callback's answer. */
export async function signInThroughGoogle(auth: Auth, profile: FakeProfile) {
  const cookies = new Cookies();
  fakeGoogleTokens(profile);
  const start = await auth.handler(
    post("/sign-in/social", {
      provider: "google",
      callbackURL: "/",
      errorCallbackURL: "/",
    }),
  );
  cookies.take(start);
  const google = new URL(((await start.json()) as { url: string }).url);
  const state = google.searchParams.get("state") ?? "";
  const callback = await auth.handler(
    new Request(`${ORIGIN}/api/auth/callback/google?code=fake&state=${state}`, {
      headers: { cookie: cookies.header() },
    }),
  );
  cookies.take(callback);
  return { cookies, callback, google };
}
