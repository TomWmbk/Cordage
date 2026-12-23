ALTER TABLE "RacketJob" ADD COLUMN "crossStringSource" TEXT;
ALTER TABLE "RacketJob" ADD COLUMN "crossStringReferenceId" INTEGER;
ALTER TABLE "RacketJob" ADD COLUMN "crossStringName" TEXT;
ALTER TABLE "RacketJob" ADD COLUMN "crossReelPurchaseId" INTEGER REFERENCES "ReelPurchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "RacketJob_crossReelPurchaseId_idx" ON "RacketJob"("crossReelPurchaseId");
