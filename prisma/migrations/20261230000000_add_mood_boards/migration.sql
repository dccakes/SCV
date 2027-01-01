-- CreateEnum
CREATE TYPE "MoodBoardItemType" AS ENUM ('IMAGE', 'PINTEREST_PIN', 'PINTEREST_BOARD');

-- CreateEnum
CREATE TYPE "MoodBoardReaction" AS ENUM ('LOVE', 'UNSURE', 'DISLIKE');

-- CreateTable
CREATE TABLE "mood_boards" (
    "id" TEXT NOT NULL,
    "wedding_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL DEFAULT 'default',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mood_boards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mood_board_items" (
    "id" TEXT NOT NULL,
    "board_id" TEXT NOT NULL,
    "type" "MoodBoardItemType" NOT NULL,
    "url" TEXT NOT NULL,
    "name" TEXT,
    "source_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mood_board_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mood_board_feedback" (
    "id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "reaction" "MoodBoardReaction",
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mood_board_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mood_boards_wedding_id_slug_key" ON "mood_boards"("wedding_id", "slug");

-- CreateIndex
CREATE INDEX "mood_board_items_board_id_created_at_idx" ON "mood_board_items"("board_id", "created_at");

-- CreateIndex
CREATE INDEX "mood_board_feedback_user_id_idx" ON "mood_board_feedback"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "mood_board_feedback_item_id_user_id_key" ON "mood_board_feedback"("item_id", "user_id");

-- AddForeignKey
ALTER TABLE "mood_boards" ADD CONSTRAINT "mood_boards_wedding_id_fkey" FOREIGN KEY ("wedding_id") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mood_board_items" ADD CONSTRAINT "mood_board_items_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "mood_boards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mood_board_feedback" ADD CONSTRAINT "mood_board_feedback_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "mood_board_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mood_board_feedback" ADD CONSTRAINT "mood_board_feedback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

