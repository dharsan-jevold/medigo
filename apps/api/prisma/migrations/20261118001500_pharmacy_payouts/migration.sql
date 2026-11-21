-- CreateTable
CREATE TABLE "PharmacyPayout" (
    "id" TEXT NOT NULL,
    "pharmacyId" TEXT NOT NULL,
    "totalDueSnapshot" DECIMAL(12,2) NOT NULL,
    "amountPaid" DECIMAL(12,2) NOT NULL,
    "balanceRemaining" DECIMAL(12,2) NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
    "reference" TEXT,
    "notes" TEXT,
    "balanceReminderAt" TIMESTAMP(3),
    "balanceReminderNote" TEXT,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PharmacyPayout_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PharmacyPayout_pharmacyId_createdAt_idx" ON "PharmacyPayout"("pharmacyId", "createdAt");

-- CreateIndex
CREATE INDEX "PharmacyPayout_balanceReminderAt_idx" ON "PharmacyPayout"("balanceReminderAt");

-- AddForeignKey
ALTER TABLE "PharmacyPayout" ADD CONSTRAINT "PharmacyPayout_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "Pharmacy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

