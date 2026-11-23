-- AlterTable
ALTER TABLE `events` ADD COLUMN `mergedIntoTaskId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `tasks` ADD COLUMN `linkedGoogleEventId` VARCHAR(255) NULL;
