-- AlterTable
ALTER TABLE "PrescriptionFile" ADD COLUMN "content" BYTEA;

-- CreateTable
CREATE TABLE "Medicine" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "strength" TEXT NOT NULL,
    "dosageForm" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Medicine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Medicine_name_active_idx" ON "Medicine"("name", "active");

-- CreateIndex
CREATE UNIQUE INDEX "Medicine_name_strength_dosageForm_key" ON "Medicine"("name", "strength", "dosageForm");
