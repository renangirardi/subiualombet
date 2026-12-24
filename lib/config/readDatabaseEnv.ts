import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

export type DatabaseEnv = z.infer<typeof schema>;

/**
 * Validated database variables. The error names the invalid variable and never
 * carries its value, which holds a password.
 */
export function readDatabaseEnv(
  source: Record<string, string | undefined> = process.env,
): DatabaseEnv {
  const result = schema.safeParse(source);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join("."));
    throw new Error(`Invalid environment variables: ${names.join(", ")}`);
  }
  return result.data;
}
