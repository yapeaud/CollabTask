/*
  Warnings:

  - You are about to drop the column `message` on the `Notification` table. All the data in the column will be lost.
  - Added the required column `type` to the `Notification` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('COMMENT_ADDED', 'COMMENT_REPLY', 'MENBER_ADDED', 'PROJECT_INVITATION', 'TASK_ASSIGNED');

-- AlterTable
ALTER TABLE "Notification" DROP COLUMN "message",
ADD COLUMN     "type" "NotificationType" NOT NULL;
