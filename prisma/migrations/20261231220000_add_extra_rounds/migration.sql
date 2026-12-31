-- AlterTable
ALTER TABLE "picks" ADD COLUMN     "extra_round_id" UUID;

-- CreateTable
CREATE TABLE "extra_rounds" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "season_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "dry_month" INTEGER NOT NULL,
    "opened_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "extra_rounds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "extra_rounds_season_id_number_key" ON "extra_rounds"("season_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "extra_rounds_season_id_dry_month_key" ON "extra_rounds"("season_id", "dry_month");

-- AddForeignKey
ALTER TABLE "picks" ADD CONSTRAINT "picks_extra_round_id_fkey" FOREIGN KEY ("extra_round_id") REFERENCES "extra_rounds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extra_rounds" ADD CONSTRAINT "extra_rounds_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extra_rounds" ADD CONSTRAINT "extra_rounds_opened_by_user_id_fkey" FOREIGN KEY ("opened_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Written by hand: the ranges of lib/draft/turnPosition.ts, which Prisma's schema
-- cannot state.
ALTER TABLE "extra_rounds" ADD CONSTRAINT "extra_rounds_number_range" CHECK ("number" BETWEEN 6 AND 16);
ALTER TABLE "extra_rounds" ADD CONSTRAINT "extra_rounds_dry_month_range" CHECK ("dry_month" BETWEEN 1 AND 11);
-- The only check replaced, by a wider one, in one statement: no moment without it.
ALTER TABLE "picks" DROP CONSTRAINT "picks_number_range", ADD CONSTRAINT "picks_number_range" CHECK ("number" BETWEEN 1 AND 64);
-- Named after `picks_number_range` in the alphabet, the order Postgres reports
-- failing checks in.
ALTER TABLE "picks" ADD CONSTRAINT "picks_round_of_extra_turn" CHECK (("number" > 20) = ("extra_round_id" IS NOT NULL));
