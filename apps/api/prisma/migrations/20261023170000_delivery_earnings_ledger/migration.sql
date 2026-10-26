CREATE TABLE "DeliveryEarning" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" TEXT NOT NULL DEFAULT 'PENDING_MANUAL_SETTLEMENT',
    "note" TEXT,
    "settledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryEarning_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DeliveryEarning_orderId_key" ON "DeliveryEarning"("orderId");
CREATE INDEX "DeliveryEarning_partnerId_createdAt_idx" ON "DeliveryEarning"("partnerId", "createdAt");
CREATE INDEX "DeliveryEarning_partnerId_status_idx" ON "DeliveryEarning"("partnerId", "status");

ALTER TABLE "DeliveryEarning" ADD CONSTRAINT "DeliveryEarning_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "DeliveryPartner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DeliveryEarning" ADD CONSTRAINT "DeliveryEarning_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
