/*
  Warnings:

  - Added the required column `author_id` to the `Notification` table without a default value. This is not possible if the table is not empty.
  - Added the required column `project_id` to the `Notification` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "author_id" TEXT NOT NULL,
ADD COLUMN     "project_id" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "Notification_author_id_project_id_idx" ON "Notification"("author_id", "project_id");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
