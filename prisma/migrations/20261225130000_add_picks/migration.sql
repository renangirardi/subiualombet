-- CreateTable
CREATE TABLE "picks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "season_id" UUID NOT NULL,
    "season_player_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "normalized_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "picks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "picks_season_id_number_key" ON "picks"("season_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "picks_season_id_normalized_name_key" ON "picks"("season_id", "normalized_name");

-- AddForeignKey
ALTER TABLE "picks" ADD CONSTRAINT "picks_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "picks" ADD CONSTRAINT "picks_season_player_id_fkey" FOREIGN KEY ("season_player_id") REFERENCES "season_players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Written by hand: the ranges of lib/draft/turnPosition.ts and pickName.ts,
-- which Prisma's schema cannot state.
ALTER TABLE "picks" ADD CONSTRAINT "picks_number_range" CHECK ("number" BETWEEN 1 AND 20);
ALTER TABLE "picks" ADD CONSTRAINT "picks_name_length" CHECK (char_length("name") BETWEEN 1 AND 80);
