import { z } from "zod";

const schema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
});

export type AuthEnv = z.infer<typeof schema>;

/**
 * Validated sign-in variables, or null when this environment has no Google
 * sign-in (previews, CI). It does not throw: the signed-out page must keep
 * working there.
 */
export function readAuthEnv(
  source: Record<string, string | undefined> = process.env,
): AuthEnv | null {
  const result = schema.safeParse(source);
  return result.success ? result.data : null;
}
