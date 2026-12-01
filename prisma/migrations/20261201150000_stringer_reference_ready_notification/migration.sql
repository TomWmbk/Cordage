-- AlterTable
ALTER TABLE "RacketJob" ADD COLUMN "readyNotifiedAt" DATETIME;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "referenceCode" TEXT;


-- Les cordeurs existants reçoivent eux aussi une référence.
UPDATE "User" SET "referenceCode" = printf('%04d', 1000 + abs(random()) % 9000) WHERE "referenceCode" IS NULL;
