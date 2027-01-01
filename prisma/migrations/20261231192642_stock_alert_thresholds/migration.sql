-- Seuil général du cordeur (5 poses, comme avant) et seuil propre à un cordage (null : le général).
ALTER TABLE "User" ADD COLUMN "lowStockPoses" INTEGER NOT NULL DEFAULT 5;
ALTER TABLE "StringReference" ADD COLUMN "lowStockPoses" INTEGER;
