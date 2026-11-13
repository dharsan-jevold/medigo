CREATE TABLE "PharmacySettlementRecord" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "reference" TEXT NOT NULL,
    "notes" TEXT,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PharmacySettlementRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PharmacySettlementRecord_createdAt_idx" ON "PharmacySettlementRecord"("createdAt");
CREATE INDEX "PharmacySettlementRecord_orderId_createdAt_idx" ON "PharmacySettlementRecord"("orderId", "createdAt");

ALTER TABLE "PharmacySettlementRecord"
ADD CONSTRAINT "PharmacySettlementRecord_orderId_fkey"
FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
