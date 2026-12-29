-- Sport de chaque pose : celui de la demande acceptée, sinon celui de la fiche client.
ALTER TABLE "RacketJob" ADD COLUMN "sport" TEXT NOT NULL DEFAULT 'Tennis';
UPDATE "RacketJob" SET "sport" = COALESCE(
    (SELECT "sport" FROM "StringingRequest" WHERE "StringingRequest"."jobId" = "RacketJob"."id"),
    (SELECT "sport" FROM "Customer" WHERE "Customer"."id" = "RacketJob"."customerId")
);

-- Sport d'une référence : celui de la majorité de ses poses, vide si elle n'a jamais servi.
ALTER TABLE "StringReference" ADD COLUMN "sport" TEXT;
UPDATE "StringReference" SET "sport" = (
    SELECT "sport" FROM "RacketJob"
    WHERE "RacketJob"."stringReferenceId" = "StringReference"."id" OR "RacketJob"."crossStringReferenceId" = "StringReference"."id"
    GROUP BY "sport" ORDER BY COUNT(*) DESC, "sport" LIMIT 1
);

CREATE TABLE "StringingLength" (
    "userId" INTEGER NOT NULL,
    "sport" TEXT NOT NULL,
    "fullCm" INTEGER NOT NULL CHECK ("fullCm" > 0),
    "mainsCm" INTEGER NOT NULL CHECK ("mainsCm" > 0),
    "crossesCm" INTEGER NOT NULL CHECK ("crossesCm" > 0),
    PRIMARY KEY ("userId", "sport"),
    CONSTRAINT "StringingLength_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Longueur prise par les poses déjà faites : une pose entière, comme l'ancien décompte.
ALTER TABLE "RacketJob" ADD COLUMN "reelCm" INTEGER;
ALTER TABLE "RacketJob" ADD COLUMN "crossReelCm" INTEGER;
UPDATE "RacketJob" SET "reelCm" = (
    SELECT CASE WHEN "StringReference"."sport" IN ('Badminton', 'Squash') THEN 1000 ELSE 1200 END
    FROM "ReelPurchase" JOIN "StringReference" ON "StringReference"."id" = "ReelPurchase"."stringReferenceId"
    WHERE "ReelPurchase"."id" = "RacketJob"."reelPurchaseId"
) WHERE "reelPurchaseId" IS NOT NULL;
UPDATE "RacketJob" SET "crossReelCm" = (
    SELECT CASE WHEN "StringReference"."sport" IN ('Badminton', 'Squash') THEN 1000 ELSE 1200 END
    FROM "ReelPurchase" JOIN "StringReference" ON "StringReference"."id" = "ReelPurchase"."stringReferenceId"
    WHERE "ReelPurchase"."id" = "RacketJob"."crossReelPurchaseId"
) WHERE "crossReelPurchaseId" IS NOT NULL;

-- Bobines comptées en poses converties en centimètres : le nombre de poses restantes ne change pas.
ALTER TABLE "ReelPurchase" RENAME COLUMN "capacity" TO "lengthCm";
ALTER TABLE "ReelPurchase" RENAME COLUMN "remaining" TO "remainingCm";
UPDATE "ReelPurchase" SET
    "lengthCm" = "lengthCm" * (SELECT CASE WHEN "sport" IN ('Badminton', 'Squash') THEN 1000 ELSE 1200 END FROM "StringReference" WHERE "StringReference"."id" = "ReelPurchase"."stringReferenceId"),
    "remainingCm" = "remainingCm" * (SELECT CASE WHEN "sport" IN ('Badminton', 'Squash') THEN 1000 ELSE 1200 END FROM "StringReference" WHERE "StringReference"."id" = "ReelPurchase"."stringReferenceId");
