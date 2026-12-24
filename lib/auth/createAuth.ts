import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import type { AuthEnv } from "@/lib/config/readAuthEnv";
import { isAllowedFriend } from "./isAllowedFriend";
import { logAuthLibrary } from "./logAuthLibrary";
import { REFUSED_CODE } from "./signInNotice";

/** 30 x 24 hours, counted from sign-in. */
const SESSION_SECONDS = 30 * 24 * 60 * 60;

/** Google's tokens are never used again, so they are not kept. */
async function dropTokens<Account extends object>(account: Account) {
  return {
    data: {
      ...account,
      accessToken: null,
      refreshToken: null,
      idToken: null,
    },
  };
}

function googleProvider(env: AuthEnv) {
  return {
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    // Lets a refused person pick a different account.
    prompt: "select_account" as const,
    // Asks for `openid email profile` and nothing granted earlier.
    includeGrantedScopes: false,
    disableIdTokenSignIn: true,
    overrideUserInfoOnSignIn: true,
    // Without this, a sign-in with no photo keeps the one this server instance
    // saw last.
    mapProfileToUser: (profile: { picture?: string }) => ({
      image: profile.picture ?? "",
    }),
  };
}

/**
 * Stateless Better Auth: no database, the session is an encrypted cookie
 * (ADR 0002). Both refresh switches are off on purpose, because by default use
 * renews a stateless session.
 */
export function createAuth(env: AuthEnv) {
  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    socialProviders: { google: googleProvider(env) },
    session: {
      expiresIn: SESSION_SECONDS,
      disableSessionRefresh: true,
      cookieCache: {
        enabled: true,
        strategy: "jwe",
        maxAge: SESSION_SECONDS,
        refreshCache: false,
      },
    },
    user: {
      // Runs at every sign-in, first or later, before a session exists.
      validateUserInfo: async ({ user }) => {
        const { email, emailVerified } = user;
        const allowed =
          typeof email === "string" &&
          isAllowedFriend({ email, emailVerified: emailVerified === true });
        return allowed ? undefined : { error: REFUSED_CODE };
      },
    },
    account: { storeAccountCookie: false },
    databaseHooks: {
      account: {
        create: { before: dropTokens },
        update: { before: dropTokens },
      },
    },
    disabledPaths: ["/update-user"],
    onAPIError: { errorURL: "/" },
    logger: { log: logAuthLibrary },
    telemetry: { enabled: false },
    // Must stay the last plugin: it writes the cookies of server actions.
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
