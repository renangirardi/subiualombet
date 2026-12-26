-- CreateTable
CREATE TABLE "deaths" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "pick_id" UUID NOT NULL,
    "died_on" DATE NOT NULL,
    "recorded_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deaths_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "deaths_pick_id_key" ON "deaths"("pick_id");

-- AddForeignKey
ALTER TABLE "deaths" ADD CONSTRAINT "deaths_pick_id_fkey" FOREIGN KEY ("pick_id") REFERENCES "picks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deaths" ADD CONSTRAINT "deaths_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Written by hand: Prisma's schema cannot express it. The server checks the
-- draft's year.
ALTER TABLE "deaths" ADD CONSTRAINT "deaths_died_on_check" CHECK ("died_on" BETWEEN '2000-01-01' AND '2100-12-31');
