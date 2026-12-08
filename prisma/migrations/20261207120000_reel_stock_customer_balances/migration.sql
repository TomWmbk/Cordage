ALTER TABLE "StringReference" ADD COLUMN "lowStockEmail" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StringReference" ADD COLUMN "lowStockNotifiedAt" DATETIME;

CREATE TABLE "ReelPurchase" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "stringReferenceId" INTEGER NOT NULL,
    "purchaseCents" INTEGER NOT NULL CHECK ("purchaseCents" >= 0),
    "capacity" INTEGER NOT NULL CHECK ("capacity" > 0),
    "remaining" INTEGER NOT NULL CHECK ("remaining" BETWEEN 0 AND "capacity"),
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReelPurchase_stringReferenceId_fkey" FOREIGN KEY ("stringReferenceId") REFERENCES "StringReference" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "ReelPurchase_stringReferenceId_id_idx" ON "ReelPurchase"("stringReferenceId", "id");

ALTER TABLE "RacketJob" ADD COLUMN "receivedCents" INTEGER CHECK ("receivedCents" >= 0);
ALTER TABLE "RacketJob" ADD COLUMN "creditAppliedCents" INTEGER NOT NULL DEFAULT 0 CHECK ("creditAppliedCents" >= 0);
ALTER TABLE "RacketJob" ADD COLUMN "reelPurchaseId" INTEGER REFERENCES "ReelPurchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "RacketJob_customerId_idx" ON "RacketJob"("customerId");
CREATE INDEX "RacketJob_reelPurchaseId_idx" ON "RacketJob"("reelPurchaseId");
