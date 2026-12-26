-- AlterTable
ALTER TABLE "season_players" ADD COLUMN     "captain_pick_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "picks_id_season_player_id_key" ON "picks"("id", "season_player_id");

-- AddForeignKey
ALTER TABLE "season_players" ADD CONSTRAINT "season_players_captain_pick_id_id_fkey" FOREIGN KEY ("captain_pick_id", "id") REFERENCES "picks"("id", "season_player_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

