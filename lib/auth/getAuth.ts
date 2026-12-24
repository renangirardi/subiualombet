import { readAuthEnv } from "@/lib/config/readAuthEnv";
import { createAuth, type Auth } from "./createAuth";

let instance: Auth | undefined;

/** The shared instance, or null where Google sign-in is not configured. */
export function getAuth(): Auth | null {
  const env = readAuthEnv();
  if (!env) return null;
  instance ??= createAuth(env);
  return instance;
}
