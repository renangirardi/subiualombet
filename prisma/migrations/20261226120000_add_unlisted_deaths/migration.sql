-- CreateTable
CREATE TABLE "unlisted_deaths" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "season_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "normalized_name" TEXT NOT NULL,
    "died_on" DATE NOT NULL,
    "recorded_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "unlisted_deaths_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "unlisted_deaths_season_id_normalized_name_key" ON "unlisted_deaths"("season_id", "normalized_name");

-- AddForeignKey
ALTER TABLE "unlisted_deaths" ADD CONSTRAINT "unlisted_deaths_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unlisted_deaths" ADD CONSTRAINT "unlisted_deaths_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Written by hand: Prisma's schema cannot express them. The range of
-- lib/draft/pickName.ts; the server checks the draft's year.
ALTER TABLE "unlisted_deaths" ADD CONSTRAINT "unlisted_deaths_name_length" CHECK (char_length("name") BETWEEN 1 AND 80);
ALTER TABLE "unlisted_deaths" ADD CONSTRAINT "unlisted_deaths_died_on_check" CHECK ("died_on" BETWEEN '2000-01-01' AND '2100-12-31');
