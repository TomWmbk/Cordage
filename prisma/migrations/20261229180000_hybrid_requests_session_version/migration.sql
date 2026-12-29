ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "StringingRequest" ADD COLUMN "crossStringSource" TEXT;
ALTER TABLE "StringingRequest" ADD COLUMN "crossStringReferenceId" INTEGER;
ALTER TABLE "StringingRequest" ADD COLUMN "crossPlayerStringName" TEXT;
