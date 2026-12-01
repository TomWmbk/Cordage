-- AlterTable
ALTER TABLE "User" ADD COLUMN "firstName" TEXT;
ALTER TABLE "User" ADD COLUMN "lastName" TEXT;
ALTER TABLE "User" ADD COLUMN "phone" TEXT;

-- CreateTable
CREATE TABLE "LinkRequest" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "stringerId" INTEGER NOT NULL,
    "playerId" INTEGER NOT NULL,
    "customerId" INTEGER,
    "initiatedBy" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LinkRequest_stringerId_fkey" FOREIGN KEY ("stringerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LinkRequest_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LinkRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StringingRequest" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "stringerId" INTEGER NOT NULL,
    "customerId" INTEGER NOT NULL,
    "sport" TEXT NOT NULL,
    "racketBrand" TEXT NOT NULL,
    "racketModel" TEXT,
    "tension" TEXT NOT NULL,
    "stringSource" TEXT NOT NULL,
    "stringReferenceId" INTEGER,
    "playerStringName" TEXT,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "jobId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StringingRequest_stringerId_fkey" FOREIGN KEY ("stringerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StringingRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Customer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "playerId" INTEGER,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "sport" TEXT NOT NULL,
    "defaultTension" TEXT,
    "defaultPrice" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Customer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Customer_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Customer" ("createdAt", "defaultPrice", "defaultTension", "email", "firstName", "id", "lastName", "phone", "sport", "userId") SELECT "createdAt", "defaultPrice", "defaultTension", "email", "firstName", "id", "lastName", "phone", "sport", "userId" FROM "Customer";
DROP TABLE "Customer";
ALTER TABLE "new_Customer" RENAME TO "Customer";
CREATE INDEX "Customer_firstName_idx" ON "Customer"("firstName");
CREATE INDEX "Customer_userId_idx" ON "Customer"("userId");
CREATE UNIQUE INDEX "Customer_userId_playerId_key" ON "Customer"("userId", "playerId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "LinkRequest_stringerId_playerId_key" ON "LinkRequest"("stringerId", "playerId");

-- CreateIndex
CREATE INDEX "StringingRequest_stringerId_status_idx" ON "StringingRequest"("stringerId", "status");

-- CreateIndex
CREATE INDEX "StringingRequest_customerId_idx" ON "StringingRequest"("customerId");

