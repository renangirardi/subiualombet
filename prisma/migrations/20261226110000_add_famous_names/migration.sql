-- CreateTable
CREATE TABLE "famous_names" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "normalized_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "famous_names_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "famous_names_normalized_name_key" ON "famous_names"("normalized_name");


-- Written by hand: the length of lib/draft/pickName.ts, which Prisma's schema
-- cannot state.
ALTER TABLE "famous_names" ADD CONSTRAINT "famous_names_name_length" CHECK (char_length("name") BETWEEN 1 AND 80);
