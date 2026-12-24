import { defineConfig } from "prisma/config";

// Prisma does not read Next.js env files by itself.
try {
  process.loadEnvFile(".env.local");
} catch {
  // Absent on Vercel and in CI, where the variables are already set.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Migrations need the direct connection. `prisma generate` needs neither.
  datasource: {
    url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "",
  },
});
