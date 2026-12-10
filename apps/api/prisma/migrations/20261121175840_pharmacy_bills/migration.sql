-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "pharmacyBillId" TEXT;

-- AlterTable
ALTER TABLE "PharmacySettlementRecord" ADD COLUMN     "billId" TEXT;

-- CreateTable
CREATE TABLE "PharmacyBill" (
    "id" TEXT NOT NULL,
    "billNumber" TEXT NOT NULL,
    "pharmacyId" TEXT NOT NULL,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "method" TEXT,
    "reference" TEXT,
    "notes" TEXT,
    "actorId" TEXT,
    "settledBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMP(3),

    CONSTRAINT "PharmacyBill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PharmacyBill_billNumber_key" ON "PharmacyBill"("billNumber");

-- CreateIndex
CREATE INDEX "PharmacyBill_pharmacyId_createdAt_idx" ON "PharmacyBill"("pharmacyId", "createdAt");

-- CreateIndex
CREATE INDEX "PharmacyBill_pharmacyId_status_idx" ON "PharmacyBill"("pharmacyId", "status");

-- CreateIndex
CREATE INDEX "PharmacyBill_status_createdAt_idx" ON "PharmacyBill"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Order_pharmacyBillId_idx" ON "Order"("pharmacyBillId");

-- CreateIndex
CREATE INDEX "PharmacySettlementRecord_billId_idx" ON "PharmacySettlementRecord"("billId");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_pharmacyBillId_fkey" FOREIGN KEY ("pharmacyBillId") REFERENCES "PharmacyBill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PharmacySettlementRecord" ADD CONSTRAINT "PharmacySettlementRecord_billId_fkey" FOREIGN KEY ("billId") REFERENCES "PharmacyBill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PharmacyBill" ADD CONSTRAINT "PharmacyBill_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "Pharmacy"("id") ON DELETE CASCADE ON UPDATE CASCADE;
